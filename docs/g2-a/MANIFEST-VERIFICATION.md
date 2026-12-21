# Manifest verification guide (G2-A / G2-A-W / G2-A-R1)

This repository keeps historical SHA-256 manifests byte-for-byte intact alongside a consolidated manifest for the current G2-A/G2-A-W documentation tree.

## Why Git blob verification is required

1. **Line-ending independence:** Git stores text blobs in this repository with LF (`\n`) line endings. On Windows checkouts with `core.autocrlf=true`, working-tree files are checked out with CRLF (`\r\n`), causing direct filesystem tools (`sha256sum -c`, `Get-FileHash`) to report false hash mismatches even when the Git blobs match.
2. **Historical commit scope:** Files documented in an earlier stage (`docs/g2-a/COMPATIBILITY-MATRIX.md`, `docs/g2-a/FINAL-REPORT.md`, `docs/g2-a/CHECKPOINT.md`, `docs/g2-a/FAILURE-SCENARIOS.md`, `docs/g2-a/METADATA-ANALYSIS.md`) were legitimately updated in later commits. Historical manifests must therefore be checked against the exact commit they certify, not against a later `HEAD`.

## Manifest inventory and scopes

| Manifest | Entries | Scope | Target commit (`--target-rev`) | Status |
| --- | --- | --- | --- | --- |
| `docs/g2-a/MANIFEST-SHA256.txt` | 13 | Historical G2-A Linux spike files (excludes itself) | `aab4a3712d9f4cfaae5074f54f21bbcfd328879b` | Preserved byte-for-byte |
| `docs/g2-a/windows/MANIFEST-SHA256.txt` | 11 | Historical G2-A-W Windows validation delta (excludes itself) | `3ef3eabb121948f3bf5a1109fe1d5bdd8b7ba4cd` | Preserved byte-for-byte |
| `docs/g2-a/MANIFEST-CONSOLIDATED-SHA256.txt` | 26 | All tracked files under `docs/g2-a/` at the current revision, sorted lexicographically by POSIX path (excludes itself) | `HEAD` (or the final G2-A-R1 commit SHA) | Current revision |

## Verifier script

`docs/g2-a/scripts/verify_manifest.py` uses only the Python 3.10+ standard library and Git. It:

- Reads the manifest blob from `--manifest-rev` (default `HEAD`).
- Reads each listed file directly from `--target-rev` via `git ls-tree` and `git cat-file blob` without working-tree text conversion.
- Rejects malformed lines, duplicate paths, unsafe or non-POSIX paths, self-references, missing blobs, non-regular objects, and SHA-256 mismatches.
- Never invokes shell interpolation (`shell=False`).

## Platform test status

| Platform | Execution status in G2-A-R1 | Notes |
| --- | --- | --- |
| Windows (PowerShell, Python 3.10+, Git for Windows) | **TESTED** | Verified on Windows x64 with `core.autocrlf=true` left unmodified, plus an explicit `core.autocrlf=false` disposable comparison. |
| Linux (bash/sh, Python 3.10+, Git) | **EXPECTED (NOT_RUN)** | Commands below are standard POSIX/Python 3; not executed on a Linux runner during G2-A-R1. |
| macOS (zsh/bash, Python 3.10+, Git) | **EXPECTED (NOT_RUN)** | Commands below are standard POSIX/Python 3; not executed on a macOS runner during G2-A-R1. |

## Reproducible commands

Run all commands from the repository root (or pass `--repo <path>`).

### Windows (PowerShell — TESTED)

```powershell
# 1. Historical G2-A Linux manifest (13/13 at original Linux commit)
python docs/g2-a/scripts/verify_manifest.py `
  --manifest docs/g2-a/MANIFEST-SHA256.txt `
  --manifest-rev HEAD `
  --target-rev aab4a3712d9f4cfaae5074f54f21bbcfd328879b

# 2. Historical G2-A-W Windows manifest (11/11 at Windows validation commit)
python docs/g2-a/scripts/verify_manifest.py `
  --manifest docs/g2-a/windows/MANIFEST-SHA256.txt `
  --manifest-rev HEAD `
  --target-rev 3ef3eabb121948f3bf5a1109fe1d5bdd8b7ba4cd

# 3. Consolidated current G2-A/G2-A-W manifest (all entries at HEAD)
python docs/g2-a/scripts/verify_manifest.py `
  --manifest docs/g2-a/MANIFEST-CONSOLIDATED-SHA256.txt `
  --manifest-rev HEAD `
  --target-rev HEAD
```

### Linux (bash/sh — EXPECTED, NOT_RUN in G2-A-R1)

```bash
# 1. Historical G2-A Linux manifest (13/13 at original Linux commit)
python3 docs/g2-a/scripts/verify_manifest.py \
  --manifest docs/g2-a/MANIFEST-SHA256.txt \
  --manifest-rev HEAD \
  --target-rev aab4a3712d9f4cfaae5074f54f21bbcfd328879b

# 2. Historical G2-A-W Windows manifest (11/11 at Windows validation commit)
python3 docs/g2-a/scripts/verify_manifest.py \
  --manifest docs/g2-a/windows/MANIFEST-SHA256.txt \
  --manifest-rev HEAD \
  --target-rev 3ef3eabb121948f3bf5a1109fe1d5bdd8b7ba4cd

# 3. Consolidated current G2-A/G2-A-W manifest (all entries at HEAD)
python3 docs/g2-a/scripts/verify_manifest.py \
  --manifest docs/g2-a/MANIFEST-CONSOLIDATED-SHA256.txt \
  --manifest-rev HEAD \
  --target-rev HEAD
```

### macOS (zsh/bash — EXPECTED, NOT_RUN in G2-A-R1)

```zsh
# 1. Historical G2-A Linux manifest (13/13 at original Linux commit)
python3 docs/g2-a/scripts/verify_manifest.py \
  --manifest docs/g2-a/MANIFEST-SHA256.txt \
  --manifest-rev HEAD \
  --target-rev aab4a3712d9f4cfaae5074f54f21bbcfd328879b

# 2. Historical G2-A-W Windows manifest (11/11 at Windows validation commit)
python3 docs/g2-a/scripts/verify_manifest.py \
  --manifest docs/g2-a/windows/MANIFEST-SHA256.txt \
  --manifest-rev HEAD \
  --target-rev 3ef3eabb121948f3bf5a1109fe1d5bdd8b7ba4cd

# 3. Consolidated current G2-A/G2-A-W manifest (all entries at HEAD)
python3 docs/g2-a/scripts/verify_manifest.py \
  --manifest docs/g2-a/MANIFEST-CONSOLIDATED-SHA256.txt \
  --manifest-rev HEAD \
  --target-rev HEAD
```
