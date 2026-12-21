# G2-D technical report

G2-D implements manual backup, published listing, verification, safe recovery
preparation and read-only diagnosis. The CLI adds explicit input grammar,
read-only plans, V1 JSON, sanitized diagnostics, and cooperative
cancellation. Store-format and published verification contracts retain the
G2-B and G2-C bases. The prepared export is available below a fresh
lowercase destination in the private recovery namespace.

The canonical main revision, tree, two parents and PR 4 head matched the
provided IDs and the read-only remote refs. The work is isolated in
`guardian/g2-d-operational-cli`. The candidate's author and committer use
the execution workspace's configured Git identity. The delivery metadata
records the exact commit, tree, single parent and authorship. The G2-D
manifest covers its documented scope without self-reference.
[Checkpoint](CHECKPOINT.md) · [Reproduction](REPRODUCE.md)

| Validation | Status | Observation |
| --- | --- | --- |
| Canonical base revision, tree, parents and PR head | PASS | Exact local Git identity and read-only remote ref comparison |
| Historical official baseline | PASS | 187/187 |
| Candidate official suite | PASS | 213/213, consisting of 187 historical and 26 G2-D cases |
| Operational subprocess integration | PASS | 26/26 targeted rerun of the included G2-D cases |
| Historical case reconciliation | PASS | 187/187 matched by name and occurrence |
| G2-C invariants | PASS | 16/16 within the Linux structural scope |
| Historical SIGKILL barriers | PASS | 3/3 targeted rerun, included in historical tests |
| Canonical historical records | PASS | 13 + 11 + 26 + 15 + 20 = 85 |
| Lockfile, script-disabled npm ci and package privacy | PASS | Canonical SHA-256 and private package flag preserved |
| Build and typecheck | PASS | Pinned compiler and Node 24 |
| CLI smoke | PASS | Synthetic export workflow and copy byte comparison |
| npm pack dry-run | PASS | Distribution inventory checked |
| Dependency audit | PASS | Registry reported zero vulnerabilities in the resolved graph |
| Sensitive-content inspection | PASS | Candidate files and sanitized logs checked for common credential formats |
| Git diff and object integrity | PASS | Diff whitespace check and strict full fsck |
| Importable bundle, full diff and delivery hashes | PASS | Re-imported in an empty repository, compared object IDs and checked the complete patch |
| Structural performance measurements | PASS | Synthetic wall time and child maximum RSS measured |
| Firestore Emulator 1.23.0 native on Linux | BLOCKED | Historical HTTP 403. The artifact was not re-requested. |
| Native cold import and readback | BLOCKED | Requires the authenticated pinned native toolchain |
| Windows G2-D | NOT_RUN | Local filesystem and ACL qualification pending |
| macOS | NOT_RUN | Local filesystem qualification pending |
| Node 26 | NOT_RUN | Declared engine, qualification pending |
| Network filesystems | NOT_RUN | Store protocol requires a qualified filesystem |
| Actual power loss | NOT_RUN | Process interruption tests do not model power loss |

The 127 directed historical regressions are part of the historical official
count. The prior independent audit and the targeted reruns do not increase
the candidate's test total. Qualification remains limited to synthetic
structure, file-set integrity and disposable preparation in the measured
Linux environment. [Test matrix](TEST-MATRIX.md) · [Performance](PERFORMANCE.md)
