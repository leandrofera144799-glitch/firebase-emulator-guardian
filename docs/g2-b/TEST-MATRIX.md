# G2-B test matrix

Executed on 2026-12-21 in the isolated Linux x86-64 Cloud workspace on
overlayfs with Node 24.22.3 (libuv 1.52.1), npm 11.19.1, Git 2.56.1 and
Python 3.12.14. PASS means its criterion was observed. FAIL means the
criterion was missed. BLOCKED means a required prerequisite was unavailable.
NOT_RUN means the check was outside the execution.

| Check | Status | Evidence |
| --- | --- | --- |
| Required base and ancestry | PASS | GitHub `main` via `git ls-remote`, local `origin/main` and initial HEAD matched the owner-supplied PR #2 merge SHA. All three historical commits were ancestors and `git fsck --strict --no-dangling` passed. |
| Historical Linux manifest | PASS | G2-A-R1 verifier on Linux, 13/13 Git blobs at `aab4a3712d9f4cfaae5074f54f21bbcfd328879b`. |
| Historical Windows manifest | PASS | Same Linux verifier, 11/11 Git blobs at `3ef3eabb121948f3bf5a1109fe1d5bdd8b7ba4cd`. This is verification of Windows evidence files. |
| Consolidated manifest | PASS | Same Linux verifier, 26/26 Git blobs at `4ca4d13bbb7f15debfcabc58f773715796fe808c`. Combined manifest entries total 50/50. |
| Consolidated path coverage | PASS | Exact sorted path set equals the 26 base-tree files under `docs/g2-a/` after excluding the consolidated manifest. The complete base has 43 tracked files. Excluding the manifest leaves 42, including 16 out of the documented manifest scope. |
| Lockfile install | PASS | `npm ci --ignore-scripts --no-audit --no-fund` and a second clean install with `--offline` both installed the same three dev packages. Lockfile SHA-256 before and after the offline install was `5736375d9d1d2d8acc990203816d975ea06773b4d713da30dd032602afdb5311`. |
| Build and typecheck | PASS | `npm run build` and `npm run typecheck` exited 0. |
| Automated foundation tests | PASS | `npm test` reported 33 passed, 0 failed, 0 skipped on the Linux workspace. |
| CLI help and version | PASS | Empty invocation, aliases, long and short forms returned exit 0. Version output was `0.1.0`. The packed CLI also executed via its shebang. |
| Invalid arguments and diagnostics | PASS | Unknown options and commands (including `backup`), conflicting commands, malformed flags and oversized input returned exit 2 without echoing argument content. Internal error coverage verifies redaction and exit 6. |
| Invalid config and safe filesystem inputs | PASS | Bad schema, version, demo ID, overlap, self-reference, unsafe paths, missing file, links, hard links, directory and FIFO cases covered with disposable directories. |
| Missing metadata and invalid JSON | PASS | Empty root, missing envelope, malformed JSON, invalid UTF-8, duplicate keys, shape drift, absent/empty binary metadata and special file were rejected. A synthetic two-file export passed structure. |
| Unrecognized Firebase versions | PASS | Both CLI and Firestore version checks rejected unsupported declarations with exit 5. |
| Inventory, limits and exit codes | PASS | Sorted inventory equality and drift, schema, file-count and byte caps, argument limits, JSON depth, unsafe path cases and all G1 exit categories exercised. |
| Package and dependency review | PASS | Local `npm pack --ignore-scripts` and extraction succeeded. `npm audit --json` and `npm audit --omit=dev --json` returned 0 advisories at all severity levels. `npm ls --omit=dev --all` showed an empty production tree. |
| Diff, sensitive data and preservation | PASS | `git diff --check` and staged diff checks passed. A pattern scan of the staged additions and file list found no credentials, private keys, raw logs or native assets. G1 documents, G2-A evidence, historical manifests and license match the base byte-for-byte. |
| Export without emulator | PASS | Repeated the existing harness's negative control using the preprovisioned Firebase CLI 16.0.1 and JDK 25.0.5.1. Firebase exited 1, reported the missing emulator and left the destination absent. The harness's overall nonzero status includes the blocked artifact check. |
| Linux Firestore Emulator 1.23.0 and dependent checks | BLOCKED | The owner reported HTTP 403 for the official artifact, consistent with the preserved G2-A evidence. The local harness saw the missing JAR and exited before startup. No acquisition was retried. Real export, empty database round trip, cold readback, platform path probes, post-export recovery and mid-export interruption remain blocked in this lane. |
| G2-C/G2-D workflows | NOT_RUN | Publication, locking, staging recovery and restore are outside the implementation. |
| Windows/macOS G2-B execution, Node 26, dedicated ext4/NTFS/APFS | NOT_RUN | Only Linux/Node 24 on overlayfs was exercised here. The Windows G2-A-W results retain their original scope. The verifier was not executed on macOS. |

## Reproduction

From the repository root:

```sh
npm ci --ignore-scripts
npm run build
npm run typecheck
npm test
node ./dist/cli/bin.js --help
node ./dist/cli/bin.js --version
node ./dist/cli/bin.js backup
npm audit --json
npm audit --omit=dev --json
git diff --check
```

`backup` is the intentional negative control and exits 2. The suite creates
its own synthetic fixture directories. Linux FIFO coverage uses the system
`mkfifo` command. For the historical verifier use the three commands in the
[G2-A-R1 guide](../g2-a/MANIFEST-VERIFICATION.md), passing the exact G2-B base
as `--manifest-rev` and as the consolidated `--target-rev`.

An independent scope check compares the consolidated Git blob with the
tracked base tree. Run with Python and Git from the repository root.

```python
import subprocess

base = "4ca4d13bbb7f15debfcabc58f773715796fe808c"
manifest = "docs/g2-a/MANIFEST-CONSOLIDATED-SHA256.txt"

def git(*args):
    return subprocess.check_output(["git", *args]).decode("utf-8")

listed = [line.split("  ", 1)[1]
          for line in git("show", f"{base}:{manifest}").splitlines()]
tree = git("ls-tree", "-r", "--name-only", "-z", base).rstrip("\0").split("\0")
scoped = sorted(path for path in tree
                if path.startswith("docs/g2-a/") and path != manifest)
assert listed == scoped and len(scoped) == 26
assert len(tree) == 43 and len(tree) - len(scoped) - 1 == 16
print("PASS: 26/26 in scope, 16 paths outside the manifest scope")
```

The [historical Windows test matrix](../g2-a/windows/RESULTS.md) records FAIL
for upstream cases including ignored missing metadata, acceptance of an
unknown declared version, and a Unicode import path. Synthetic Guardian
rejection tests above applied independent acceptance criteria. The source
fixture is a synthetic JSON reproduction of the observed envelope.
