# G2-B-R2 test matrix

Local execution on 2026-12-21 used Linux x86-64 over overlayfs, Node 24.22.3,
npm 11.19.1, Python 3.12.14 and Git 2.56.1. PASS means the stated criterion
was observed. FAIL denotes a missed criterion. BLOCKED requires an
unavailable prerequisite. NOT_RUN identifies an unexecuted check.

| Check | Status | Evidence |
| --- | --- | --- |
| Candidate identity, ancestry and Git storage | PASS | Original local branch at `457cd7d94f4898dcccfe0ce137e86bf1a5067f33`, with direct parent `4ca4d13bbb7f15debfcabc58f773715796fe808c`. All three historical ancestors exist. `git fsck --strict --no-dangling` passed. |
| Original suite on the original candidate | PASS | Official `npm test` ran 33 tests, with 33 passed, 0 failed and 0 skipped, before source edits. |
| Four original negative cases | FAIL on candidate, PASS on R2 | Numeric schema token, numeric inventory size token, closed stdout and unknown hidden property reproduced. The schema-token criterion was exercised independently through config and manifest loaders. See [before/after findings](FINDINGS.md) and [sanitized evidence](EVIDENCE.md). |
| Original suite on R2 | PASS | The same 33 tests passed through official `npm test` without edits to the original tests. |
| New R2 tests | PASS | 12 new tests passed. Official total 45 passed, 0 failed, 0 skipped. |
| Build and typecheck | PASS | Official `npm run build` and `npm run typecheck` used the pinned installed compiler and Node declarations. |
| Help, version and exit statuses | PASS | Help and `0.1.0` both exited 0. Unknown argument exited 2. Synchronous internal failure and failed writes exited 6. No pending child remained. |
| Dependency preservation | PASS | Package and lockfile bytes match the original candidate. Installed npm metadata matches all three locked versions and integrity fields. No runtime npm packages. |
| Reproducible installation | NOT_RUN | The retained installation matched the lockfile. No additional install was authorized for this run. |
| npm advisory audit | PASS | Both regular and production-only audit commands exited 0 and returned zero advisories in every severity category. |
| Build contents | PASS | 14 expected JavaScript files, an executable shebang and 17 expected tarball entries in `npm pack --dry-run --ignore-scripts`. No publication was performed. |
| Diff and sensitive additions | PASS | `git diff --check` passed. A targeted scan of changed paths and added lines found no credentials, private keys, raw logs, caches or packages in the commit. |
| Historical manifests | PASS | Linux verifier returned 13/13 historical Linux, 11/11 historical Windows and 26/26 consolidated blobs (50/50 total). |
| Consolidated manifest scope | PASS | Exact match to all 26 base Git-tree files in `docs/g2-a/` excluding the consolidated manifest. 16 other base paths are outside that scope. |
| Historical materials | PASS | G1 docs, G2-A docs and evidence, the original G2-B commit and MIT license are preserved. |
| Firestore 1.23.0 and native Linux steps | BLOCKED | Official artifact remains blocked by HTTP 403. Real export, cold import, recovery and native qualification depend on it. |
| R2 Windows, macOS and Node 26 | NOT_RUN | This run used Linux with Node 24. |
| G2-C, native publication and restore | NOT_RUN | Separate stage and acceptance gates. |

## Reproduction with the pinned toolchain already installed

```sh
npm run build
npm run typecheck
npm test
node ./dist/cli/bin.js --help
node ./dist/cli/bin.js --version
node ./dist/cli/bin.js --invalid
npm audit --json
npm audit --omit=dev --json
npm pack --dry-run --ignore-scripts
git diff --check 457cd7d94f4898dcccfe0ce137e86bf1a5067f33 HEAD
```

The intentional negative CLI probe exits 2. The POSIX pipe fixture uses
Python 3 for real anonymous pipes. Other platform-specific checks are
reported separately. Use the [historical verifier guide](../g2-a/MANIFEST-VERIFICATION.md)
with the main base SHA `4ca4d13bbb7f15debfcabc58f773715796fe808c` as the
manifest revision and consolidated target. The path-set comparison in the
[original G2-B matrix](../g2-b/TEST-MATRIX.md) verifies coverage.
