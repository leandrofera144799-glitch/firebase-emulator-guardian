# Test matrix

All results below refer to the G2-D Linux overlayfs structural lane. The
historical baseline and the candidate ran the same 187 historical cases.
Each case is reconciled by test name and occurrence in the evidence log.
The 26 operational tests are additional cases. Targeted reruns of historical
tests are subsets of the official suite.

## Operational coverage

| Area | Cases |
| --- | --- |
| Grammar and configuration | Every command help, duplicate and unknown switches, missing confirmations, long and malformed tokens, nested config, wrong demo project, reserved recovery conflicts, duplicate JSON keys and bounds. |
| Backup, list and verify | Two publications and order, empty store, limits, staged entry exclusion, distinct provenance, invalid or missing manifest, Firebase envelope and binary cases, inventory mismatch, missing ID, verification and release compound diagnostic. |
| Restore and authorization | Independent content and inode checks, no overwrite, case-folded vacancy, wrong project, confined recovery area, lease held through source verify and copy, preserved snapshots and source, unowned entries preserved. |
| Plan and doctor | No lease or destination created by plans, closed-path blockers, valid and absent configuration, producer version distinctions, lock occupancy and store status. |
| Faults | ENOENT by absence, EACCES in copy and release, EIO at publication and ambiguous rename, EXDEV at backup and preparation boundaries, file changes during restore, directory changes during listing. |
| Limits and filesystem entries | Input/config/manifest limits, sparse over-1-TiB file, path-depth limits, 10,001-file historical test, symlink, hardlink, case alias, FIFO, private mode and overlap. |
| Signals and output | Real subprocess SIGINT and SIGTERM before backup or preparation, SIGTERM after publish, original SIGKILL stages, anonymous POSIX EPIPE cases on operational JSON and text streams. |

## G2-C invariant reconciliation

| ID | Status | Evidence in the complete official suite |
| --- | --- | --- |
| I-01 | PASS | Historical baseline survival on faults and independent publication, and CLI backup-boundary cases check prior generation bytes. |
| I-02 | PASS | Historical barriers on either side of publication, complete staged verification, and CLI rename faults. |
| I-03 | PASS | Historical published lookup excludes staging, and the CLI list test retains namespace separation. |
| I-04 | PASS | Historical in-process and independent process contention, and CLI backup/verify/restore lease contention. |
| I-05 | PASS | Historical replaced lock, owner and stale lease tests, and structured release failure in the CLI. |
| I-06 | PASS | Historical malformed, incomplete and SIGKILL lock tests, and readonly doctor observation. |
| I-07 | PASS | Historical vacancy, case alias, EXDEV and EEXIST cases, and CLI destination reuse and alias checks. |
| I-08 | PASS | Historical staged byte checks and exact inventory, and CLI verified-copy cases. |
| I-09 | PASS | Historical root safety and CLI overlap, confinement and cross-device failures. |
| I-10 | PASS | Historical and CLI symbolic links, hardlinks, case aliases, FIFOs and portable-name tests. |
| I-11 | PASS | Historical precommit faults, cancellations and preserved prior data. CLI covers release, EXDEV and interrupted writes. |
| I-12 | PASS | Historical postcommit and uncertainty tests, and CLI pre/post-rename result and ID checks. |
| I-13 | PASS | Historical reverse journal and replacement tests, and CLI preparation keeps an unowned entry. |
| I-14 | PASS | Historical orphan preservation and CLI ambiguous rename retention. |
| I-15 | PASS | Synthetic fixture verification, CLI structural/integrity states and explicit native qualification gates. |
| I-16 | PASS | Historical contracts and exact R1-F01, R1-F02, R3-F01 and R5-F01 regression suite retained. |

The explicit SIGKILL rerun targets `lock-metadata`, `before-rename` and
`after-rename`. All three are included in the historical total. The
independent 71-case G2-C audit belongs to the prior stage and is not counted
here. [Gate summary](REPORT.md)
