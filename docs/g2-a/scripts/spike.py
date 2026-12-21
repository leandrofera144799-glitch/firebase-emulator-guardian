#!/usr/bin/env python3
"""Disposable POSIX compatibility drill. Run with Python 3.10+."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import resource
import shutil
import signal
import socket
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import ProxyHandler, Request, build_opener

PIN = "16.0.1"
JAR_NAME = "cloud-firestore-emulator-v1.23.0.jar"
JAR_SHA256 = "05fc86a1b77fd2c2cb145b54a23755a48fdd990699aff2916b8d560bff55867a"
META = "firebase-export-metadata.json"
DOCS = ("sentinel-alpha", "sentinel-beta")
HTTP = build_opener(ProxyHandler({}))


def sha256(file):
    digest = hashlib.sha256()
    with file.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def inventory(root):
    return {
        file.relative_to(root).as_posix(): {"bytes": file.stat().st_size, "sha256": sha256(file)}
        for file in sorted(root.rglob("*")) if file.is_file()
    }


def fields(generation, name):
    return {
        "generation": {"integerValue": str(generation)},
        "marker": {"stringValue": name},
        "valid": {"booleanValue": True},
    }


def free_ports():
    with socket.socket() as first, socket.socket() as second:
        first.bind(("127.0.0.1", 0))
        second.bind(("127.0.0.1", 0))
        return first.getsockname()[1], second.getsockname()[1]


class Drill:
    def __init__(self, root, cli, node, java):
        self.root = root
        self.project = f"demo-guardian-{root.name.rsplit('-', 1)[-1].replace('_', '-')}"
        self.cache = root / "cache"
        for child in ("cache", "home", "config", "tmp"):
            (root / child).mkdir()
        self.env = {
            "HOME": str(root / "home"), "XDG_CONFIG_HOME": str(root / "config"),
            "TMPDIR": str(root / "tmp"), "FIREBASE_EMULATORS_PATH": str(self.cache),
            "PATH": f"{java.parent}:/usr/bin:/bin", "CI": "true", "LANG": "C.UTF-8",
        }
        self.command = [str(node), str(cli)]
        self.port, hub = free_ports()
        self.options = ["--project", self.project, "--config", "firebase.json",
                        "--non-interactive", "--only", "firestore"]
        config = {
            "firestore": {"rules": "firestore.rules"},
            "emulators": {
                "firestore": {"host": "127.0.0.1", "port": self.port},
                "hub": {"host": "127.0.0.1", "port": hub},
                "ui": {"enabled": False},
            },
        }
        (root / "firebase.json").write_text(json.dumps(config))
        (root / "firestore.rules").write_text(
            "rules_version = '2'; service cloud.firestore { "
            "match /databases/{database}/documents { "
            "match /fixtures/{doc} { allow read, write: if true; } } }\n"
        )
        self.checks = {}

    def record(self, name, status, **data):
        self.checks[name] = {"status": status, **data}

    def request(self, name, contents=None):
        url = (f"http://127.0.0.1:{self.port}/v1/projects/{self.project}"
               f"/databases/(default)/documents/fixtures/{name}")
        body = json.dumps({"fields": contents}).encode() if contents is not None else None
        request = Request(url, data=body, method="PATCH" if body is not None else "GET",
                          headers={"Content-Type": "application/json"})
        try:
            with HTTP.open(request, timeout=2) as response:
                return response.status, json.load(response).get("fields")
        except HTTPError as error:
            return error.code, None

    def launch(self, phase, source=None):
        args = self.command + ["emulators:start", *self.options]
        if source is not None:
            args.extend(["--import", str(source)])
        with (self.root / f"{phase}.private.log").open("wb") as log:
            return subprocess.Popen(args, cwd=self.root, env=self.env,
                                    stdout=log, stderr=log, start_new_session=True)

    def ready(self, process):
        deadline = time.monotonic() + 40
        while time.monotonic() < deadline:
            if process.poll() is not None:
                return "process-exited"
            try:
                status, _ = self.request(DOCS[0])
                if status in (200, 404):
                    return "ready"
            except (URLError, TimeoutError, ConnectionResetError):
                pass
            time.sleep(0.25)
        return "timeout"

    @staticmethod
    def stop(process, sig=signal.SIGINT):
        if process.poll() is None:
            # First give the Firebase CLI its normal shutdown signal.
            if sig == signal.SIGKILL:
                os.killpg(process.pid, sig)
            else:
                process.send_signal(sig)
            try:
                return process.wait(timeout=15), True
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                return process.wait(), False
        # A failed CLI can leave a process in the group it created.
        try:
            os.killpg(process.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        return process.returncode, False

    def export(self, destination):
        assert not destination.exists()
        start = time.monotonic()
        with (self.root / f"{destination.name}.private.log").open("wb") as log:
            result = subprocess.run(self.command + ["emulators:export", str(destination),
                                                    *self.options],
                                    cwd=self.root, env=self.env, stdout=log, stderr=log,
                                    timeout=40, check=False)
        return result.returncode, round(time.monotonic() - start, 3)

    def import_probe(self, name, source, expected):
        start = time.monotonic()
        process = self.launch(name, source)
        try:
            readiness = self.ready(process)
            observed = tuple(self.request(doc) for doc in DOCS) if readiness == "ready" else ()
        finally:
            exit_code, stopped = self.stop(process)
        self.record(name, "PASS" if (readiness == "ready" and observed == expected
                                     and stopped and exit_code == 0) else "FAIL",
                    readiness=readiness, read_http=[status for status, _ in observed],
                    exact_fields=observed == expected, exit_code=exit_code,
                    controlled_stop=stopped, elapsed_s=round(time.monotonic() - start, 3))

    def negative_import(self, name, source):
        process = self.launch(name, source)
        try:
            readiness = self.ready(process)
            observed = [self.request(doc)[0] for doc in DOCS] if readiness == "ready" else []
        finally:
            exit_code, stopped = self.stop(process)
        rejected = readiness == "process-exited" and exit_code != 0
        self.record(name, "PASS" if rejected else "FAIL",
                    readiness=readiness, read_http=observed, exit_code=exit_code,
                    controlled_stop=stopped, criterion="reject invalid import at startup")

    def run(self, jar):
        code, seconds = self.export(self.root / "no-emulator")
        missing_hub = "Did not find any running emulators for project" in (
            self.root / "no-emulator.private.log"
        ).read_text(errors="replace")
        created = (self.root / "no-emulator").exists()
        self.record("export_without_emulator", "PASS" if code != 0 and missing_hub and not created
                    else "FAIL", exit_code=code, elapsed_s=seconds, destination_created=created,
                    missing_hub_diagnostic=missing_hub)
        if not jar.is_file():
            self.record("artifact", "BLOCKED", reason="Firebase-pinned JAR missing")
            return
        if jar.stat().st_size != 139904327 or sha256(jar) != JAR_SHA256:
            self.record("artifact", "FAIL", reason="Firebase-pinned size or SHA-256 mismatch")
            return
        shutil.copyfile(jar, self.cache / JAR_NAME)
        self.record("artifact", "PASS", bytes=jar.stat().st_size, sha256=JAR_SHA256)
        start = time.monotonic()
        first = self.launch("initial")
        v1, v2, empty = (self.root / name for name in ("snapshot one café", "snapshot-two", "empty-data"))
        try:
            readiness = self.ready(first)
            self.record("initial_start", "PASS" if readiness == "ready" else "FAIL",
                        readiness=readiness, elapsed_s=round(time.monotonic() - start, 3))
            if readiness != "ready":
                return
            code, seconds = self.export(empty)
            self.record("empty_dataset_export", "PASS" if code == 0 and (empty / META).is_file()
                        else "FAIL", exit_code=code, elapsed_s=seconds)
            for generation, destination in ((1, v1), (2, v2)):
                for doc in DOCS:
                    expected = fields(generation, doc)
                    if self.request(doc, expected) != (200, expected) or self.request(doc) != (200, expected):
                        self.record("synthetic_write_read", "FAIL", generation=generation)
                        return
                self.record("synthetic_write_read", "PASS", generation=generation, documents=len(DOCS))
                code, seconds = self.export(destination)
                ok = code == 0 and (destination / META).is_file()
                self.record(f"export_generation_{generation}", "PASS" if ok else "FAIL",
                            exit_code=code, elapsed_s=seconds)
                if not ok:
                    return
        finally:
            code, controlled = self.stop(first)
            self.record("controlled_shutdown", "PASS" if controlled and code == 0 else "FAIL",
                        exit_code=code)
        prior = inventory(v1)
        later = inventory(v2)
        raw = json.loads((v1 / META).read_text())
        firestore = raw.get("firestore", {})
        envelope_ok = raw.get("version") == PIN and firestore == {
            "version": "1.23.0", "path": "firestore_export",
            "metadata_file": "firestore_export/firestore_export.overall_export_metadata",
        }
        self.record("metadata", "PASS" if envelope_ok and firestore["metadata_file"] in prior else "FAIL",
                    native_cli=raw.get("version"), firestore=firestore, files=prior,
                    total_bytes=sum(record["bytes"] for record in prior.values()))
        restored = self.root / "restore copy Ω"
        shutil.copytree(v1, restored)
        self.import_probe("cold_readback", restored, tuple((200, fields(1, doc)) for doc in DOCS))
        if (empty / META).is_file():
            self.import_probe("empty_dataset_import", empty, ((404, None), (404, None)))
        for name in ("empty_directory", "missing_metadata", "invalid_json", "missing_binary_metadata"):
            source = self.root / name
            if name == "empty_directory":
                source.mkdir()
            else:
                shutil.copytree(v2, source)
                if name == "missing_metadata":
                    (source / META).unlink()
                elif name == "invalid_json":
                    (source / META).write_text("{")
                else:
                    (source / "firestore_export/firestore_export.overall_export_metadata").unlink(missing_ok=True)
            self.negative_import(name, source)
        if envelope_ok:
            source = self.root / "corrupted-binary"
            shutil.copytree(v2, source)
            (source / firestore["metadata_file"]).write_bytes(b"corrupted")
            self.negative_import("corrupted_binary", source)
            source = self.root / "unknown-version"
            shutil.copytree(v2, source)
            raw["firestore"]["version"] = "999.0.0"
            (source / META).write_text(json.dumps(raw))
            self.negative_import("unknown_advertised_version", source)
        process = self.launch("kill_after_export", v2)
        try:
            readiness = self.ready(process)
        finally:
            code, killed = self.stop(process, signal.SIGKILL)
        self.record("forced_shutdown_after_export", "PASS" if readiness == "ready" and killed
                    and code == -signal.SIGKILL else "FAIL", readiness=readiness, exit_code=code)
        if readiness == "ready":
            self.import_probe("recovery_after_kill", v1, tuple((200, fields(1, doc)) for doc in DOCS))
        unchanged = inventory(v1) == prior and inventory(v2) == later
        self.record("preserved_generations", "PASS" if unchanged else "FAIL")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for option in ("node", "cli", "java", "jar", "work", "report"):
        parser.add_argument(f"--{option}", type=Path, required=True)
    args = parser.parse_args()
    os.umask(0o077)
    args.work.mkdir(parents=True, exist_ok=True)
    root = Path(tempfile.mkdtemp(prefix="drill-", dir=args.work.resolve()))
    drill = Drill(root, args.cli.resolve(), args.node.resolve(), args.java.resolve())
    try:
        node = subprocess.check_output([str(args.node.resolve()), "--version"], env=drill.env,
                                       text=True, timeout=10).strip()
        cli = subprocess.check_output(drill.command + ["--version"], cwd=root, env=drill.env,
                                      text=True, timeout=10).strip()
        java = subprocess.check_output([str(args.java.resolve()), "-version"], env=drill.env,
                                       text=True, stderr=subprocess.STDOUT, timeout=10).splitlines()[0]
        pinned = node.startswith("v24.") and cli == PIN and bool(re.search(r'"25(?:[."])', java))
        drill.record("toolchain", "PASS" if pinned else "FAIL", node=node, cli=cli, java=java)
        if pinned:
            drill.run(args.jar.resolve())
    except (OSError, subprocess.SubprocessError, ValueError) as error:
        # Logs remain in the private work directory. Avoid copying raw process messages.
        drill.record("harness_error", "FAIL", error_type=type(error).__name__)
    resource_usage = resource.getrusage(resource.RUSAGE_CHILDREN)
    result = {"platform": os.uname().sysname, "machine": os.uname().machine,
              "checks": drill.checks,
              "child_resources": {"user_s": round(resource_usage.ru_utime, 3),
                                  "system_s": round(resource_usage.ru_stime, 3),
                                  "max_rss_native_units": resource_usage.ru_maxrss}}
    with args.report.open("x", encoding="utf-8") as report:
        json.dump(result, report, indent=2)
        report.write("\n")
    print(json.dumps(result, indent=2))
    return int(not drill.checks or any(record["status"] != "PASS" for record in drill.checks.values())
               or "cold_readback" not in drill.checks)


if __name__ == "__main__":
    raise SystemExit(main())
