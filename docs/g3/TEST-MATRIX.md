# G3 test matrix

Linux x86-64, overlayfs, Node 24.22.3 and npm 11.19.1. Reused the existing
installed packages against the identical lockfile. PASS records an executed
criterion. FAIL records an executed unmet criterion. BLOCKED records a missing
prerequisite. NOT_RUN identifies checks outside this run.

| Check | Status | Evidence |
| --- | --- | --- |
| Official suite before changes | PASS | 225/225, 0 skipped |
| Directed G3 probes on original build | FAIL | 4/8 fail. Missing, changed or unexpected exposure and text reporting returned 0 where 6 was expected. Four controls passed |
| Official suite on G3, build and typecheck | PASS | 233/233 including all 225 baseline cases and eight G3 cases, 0 skipped. No original test edits |
| Source validation | PASS | Historical cases for missing manifest or snapshot, invalid manifest and Firebase metadata, missing or extra file, size and digest, unsupported versions, case collisions and link/object checks |
| Destination and copy | PASS | Existing destination, path controls, preserved generations, independent copy corruption detection, partial write and read faults in historical tests. New occupied-destination test verifies the copy and source |
| Exposure | PASS | Real rename followed by controlled missing destination, altered payload or unexpected sibling each reports inspection; text and JSON tested |
| Failure and lease | PASS | Backup sync and rename cases, restore rename ambiguity and cancellation from the base. G3 adds failed file sync, failed release, and POSIX SIGKILL during preparation, with artifact preservation and replay checks |
| npm audit | PASS | Registry response showed zero advisories for the retained lockfile |
| Historical manifests and full G2-A scope | PASS | 13 + 11 + 26 + 15 + 20 + 54 + 8 = 147 expected blob digests across seven original revisions; the consolidated 26-path scope matches the main G2-A tree |
| Windows historical durability | FAIL (historical) | NTFS directory fsync EPERM; incomplete publication remains exit 6 |
| Native Linux Firestore 1.23.0 | BLOCKED | Canonical URL HEAD hit proxy CONNECT HTTP 403, JAR absent. Native real export, import and readback remain blocked |
| G3 Windows, macOS, Node 26, network filesystems, power loss | NOT_RUN | Requires matching environments and explicit qualification |

Run `npm run typecheck` and `npm test` on the imported tree. Run
`node --test test/g3-recovery.test.mjs` after the build for focused execution.
The alternate baseline lane copies only the directed tests and fault fixture
to a disposable checkout of the exact parent, then uses that checkout's
compiled CLI. The fault fixture is preloaded explicitly by the tests.
