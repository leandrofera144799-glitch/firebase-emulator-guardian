#!/usr/bin/env python3
"""Verify SHA-256 manifests against raw Git blob bytes at an explicit revision.

Uses only the Python standard library and Git. Computes SHA-256 digests directly
from Git blob objects without working-tree text or line-ending conversion, and
separates the revision holding the manifest from the revision being verified.
"""

from __future__ import annotations

import argparse
import hashlib
import re
import subprocess
import sys
from pathlib import Path

HEX64_RE = re.compile(r"^[0-9a-f]{64}$")
LINE_RE = re.compile(r"^([0-9a-f]{64})  (.+)$")
WIN_DRIVE_RE = re.compile(r"^[A-Za-z]:")
REGULAR_BLOB_MODES = frozenset({"100644", "100755"})


class ManifestVerificationError(Exception):
    """Raised when arguments, revisions, or manifest syntax are invalid."""


def run_git(repo: Path, args: list[str]) -> bytes:
    """Execute a Git command without shell interpolation and return stdout bytes."""
    proc = subprocess.run(
        ["git", "-C", str(repo), *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
        shell=False,
    )
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", errors="replace").strip()
        raise ManifestVerificationError(f"git {' '.join(args)} failed: {err}")
    return proc.stdout


def validate_rev_syntax(rev: str, label: str) -> None:
    """Reject empty, option-like, or control-character revisions."""
    if not rev:
        raise ManifestVerificationError(f"{label} must not be empty.")
    if rev.startswith("-"):
        raise ManifestVerificationError(f"{label} must not start with '-': {rev!r}")
    if any(ch.isspace() or ord(ch) < 0x20 or ord(ch) == 0x7F or ch == ":" for ch in rev):
        raise ManifestVerificationError(f"{label} contains unsafe characters: {rev!r}")


def resolve_commit(repo: Path, rev: str, label: str) -> str:
    """Resolve an explicit Git revision to a canonical 40-hex commit SHA."""
    validate_rev_syntax(rev, label)
    out = run_git(repo, ["rev-parse", "--verify", "--end-of-options", f"{rev}^{{commit}}"])
    commit = out.decode("ascii").strip()
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ManifestVerificationError(f"Unable to resolve {label} {rev!r} to a commit.")
    return commit


def validate_repo_path(path: str, label: str) -> str:
    """Validate that a manifest path is a safe repository-relative POSIX path."""
    if not path:
        raise ManifestVerificationError(f"{label}: empty path.")
    if path != path.strip():
        raise ManifestVerificationError(f"{label}: leading or trailing whitespace in path: {path!r}")
    if "\\" in path:
        raise ManifestVerificationError(f"{label}: backslash not allowed in POSIX path: {path!r}")
    if path.startswith("/") or path.endswith("/"):
        raise ManifestVerificationError(f"{label}: absolute or trailing-slash path not allowed: {path!r}")
    if WIN_DRIVE_RE.match(path):
        raise ManifestVerificationError(f"{label}: Windows drive prefix not allowed: {path!r}")
    if path.startswith("-") or ":" in path:
        raise ManifestVerificationError(f"{label}: unsafe leading '-' or ':' in path: {path!r}")
    if any(ord(ch) < 0x20 or ord(ch) == 0x7F for ch in path):
        raise ManifestVerificationError(f"{label}: control characters not allowed in path: {path!r}")

    segments = path.split("/")
    for seg in segments:
        if seg in ("", ".", ".."):
            raise ManifestVerificationError(f"{label}: unsafe path segment {seg!r} in {path!r}")
    return path


def read_blob_by_path(repo: Path, commit: str, relpath: str) -> bytes:
    """Look up a regular-file blob in a commit tree and return its raw bytes."""
    ls_out = run_git(repo, ["ls-tree", "-z", commit, "--", relpath])
    if not ls_out:
        raise FileNotFoundError(relpath)

    records = [r for r in ls_out.split(b"\x00") if r]
    if len(records) != 1:
        raise ManifestVerificationError(f"Expected single tree entry for {relpath!r}, found {len(records)}.")

    header, raw_name = records[0].split(b"\t", 1)
    name = raw_name.decode("utf-8", errors="strict")
    if name != relpath:
        raise ManifestVerificationError(f"Tree entry mismatch: expected {relpath!r}, got {name!r}.")

    mode, obj_type, obj_id = header.decode("ascii").split(" ")
    if obj_type != "blob" or mode not in REGULAR_BLOB_MODES:
        raise ManifestVerificationError(
            f"Unsupported Git object for {relpath!r}: mode={mode}, type={obj_type}."
        )

    return run_git(repo, ["cat-file", "blob", obj_id])


def parse_manifest(raw_bytes: bytes, manifest_path: str) -> list[tuple[str, str]]:
    """Parse and strictly validate a SHA-256 manifest."""
    try:
        text = raw_bytes.decode("utf-8", errors="strict")
    except UnicodeDecodeError as exc:
        raise ManifestVerificationError(f"Manifest is not valid UTF-8: {exc}") from exc

    if not text:
        raise ManifestVerificationError("Manifest is empty.")

    # Split on LF without silently accepting embedded CR in paths.
    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines.pop()
    if not lines:
        raise ManifestVerificationError("Manifest contains no entries.")

    entries: list[tuple[str, str]] = []
    seen_paths: set[str] = set()

    for idx, line in enumerate(lines, start=1):
        if "\r" in line:
            raise ManifestVerificationError(
                f"Line {idx}: CR character found in manifest line; expected canonical LF blob."
            )
        match = LINE_RE.match(line)
        if not match:
            raise ManifestVerificationError(
                f"Line {idx}: invalid manifest format (expected '<64-lowercase-hex>  <path>')."
            )
        digest, relpath = match.group(1), match.group(2)
        if not HEX64_RE.fullmatch(digest):
            raise ManifestVerificationError(f"Line {idx}: invalid SHA-256 digest.")
        validate_repo_path(relpath, f"Line {idx}")
        if relpath == manifest_path:
            raise ManifestVerificationError(
                f"Line {idx}: manifest self-reference is not allowed: {relpath!r}"
            )
        if relpath in seen_paths:
            raise ManifestVerificationError(f"Line {idx}: duplicate entry for path: {relpath!r}")
        seen_paths.add(relpath)
        entries.append((digest, relpath))

    return entries


def verify_manifest(
    repo: Path,
    manifest_path: str,
    manifest_rev: str,
    target_rev: str,
) -> tuple[int, int, list[str]]:
    """Verify all entries of manifest_path@manifest_rev against blobs in target_rev."""
    validate_repo_path(manifest_path, "--manifest")
    resolved_manifest_rev = resolve_commit(repo, manifest_rev, "--manifest-rev")
    resolved_target_rev = resolve_commit(repo, target_rev, "--target-rev")

    try:
        manifest_bytes = read_blob_by_path(repo, resolved_manifest_rev, manifest_path)
    except FileNotFoundError as exc:
        raise ManifestVerificationError(
            f"Manifest {manifest_path!r} not found at revision {resolved_manifest_rev}."
        ) from exc

    entries = parse_manifest(manifest_bytes, manifest_path)

    ok_count = 0
    failures: list[str] = []

    print(f"Manifest: {manifest_path} @ {resolved_manifest_rev}")
    print(f"Target:   {resolved_target_rev}")
    print(f"Entries:  {len(entries)}")

    for expected_sha, relpath in entries:
        try:
            blob_bytes = read_blob_by_path(repo, resolved_target_rev, relpath)
        except FileNotFoundError:
            msg = f"MISSING   {relpath}"
            print(msg)
            failures.append(msg)
            continue

        actual_sha = hashlib.sha256(blob_bytes).hexdigest()
        if actual_sha == expected_sha:
            print(f"OK        {relpath}")
            ok_count += 1
        else:
            msg = f"MISMATCH  {relpath} (expected {expected_sha}, got {actual_sha})"
            print(msg)
            failures.append(msg)

    return ok_count, len(entries), failures


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Verify a SHA-256 manifest against raw Git blob bytes at an explicit commit, "
            "independent of working-tree line endings."
        )
    )
    parser.add_argument(
        "--repo",
        type=Path,
        default=Path("."),
        help="Path to the Git repository (default: current directory).",
    )
    parser.add_argument(
        "--manifest",
        required=True,
        help="Repository-relative POSIX path to the manifest file.",
    )
    parser.add_argument(
        "--manifest-rev",
        default="HEAD",
        help="Git revision from which to read the manifest blob (default: HEAD).",
    )
    parser.add_argument(
        "--target-rev",
        required=True,
        help="Explicit Git revision whose blob bytes are verified against the manifest.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        ok_count, total, failures = verify_manifest(
            repo=args.repo,
            manifest_path=args.manifest,
            manifest_rev=args.manifest_rev,
            target_rev=args.target_rev,
        )
    except ManifestVerificationError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    if failures:
        print(f"FAIL: {ok_count}/{total} verified, {len(failures)} failed.", file=sys.stderr)
        return 1

    print(f"PASS: {ok_count}/{total} verified.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
