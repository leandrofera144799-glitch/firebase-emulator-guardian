# Invariant matrix

PASS describes the observed Linux overlayfs structural scope. All tests
assume a private authorized store and a completed, quiescent source. The
[security review](SECURITY.md) records limits that apply to every row.

| ID | Status | Mechanism and response to failure | Evidence and limits |
| --- | --- | --- | --- |
| I-01 | PASS | Publication addresses one vacant generation. Cleanup has no published path. | Prior manifest and export bytes checked after transactions, faults and process exits. Direct changes outside Guardian can still alter data. |
| I-02 | PASS | Complete staged tree passes verification before a single rename. | IPC pause and SIGKILL on both sides of commit. Local atomic visibility assumed. |
| I-03 | PASS | Verifier only opens `snapshots/<id>` under the lease. | A stage with a valid ID remains invisible. Future listing must use the same boundary. |
| I-04 | PASS | Exclusive mkdir is the only acquisition mechanism. | In-process contention, two and five independent processes, and simultaneous race. Filesystem exclusivity is required. |
| I-05 | PASS | Verify lease identity and token before unlink. Release is single-attempt. | Token replacement, directory replacement and stale handle tests. Portable pathname race limitations apply. |
| I-06 | PASS | Unrecognized or interrupted locks block and remain. | Empty, corrupt, unknown and non-directory locks, failed metadata and SIGKILL. No age or PID logic. |
| I-07 | PASS | Check case-folded vacancy under lease immediately before rename. | Empty destination and case alias preserved, EXDEV and EEXIST forbid fallback. Scope excludes non-cooperating writers. |
| I-08 | PASS | Validate envelope, strict manifest and exact staged inventory before rename. | Known SHA-256, empty and binary content, missing, extra, mutation and size/hash disagreements. |
| I-09 | PASS | Require canonical, separate roots, portable relative names, link-free traversal and device checks. | Absolute/traversal references, root overlaps and symlink fixtures. Unsupported mount and race cases remain outside scope. |
| I-10 | PASS | Reject aliases, specials, multiple links and incompatible path segments. | Regular and directory symlinks, hardlink, FIFO, reserved names and case/type conflicts on Linux. Windows junctions remain unqualified. |
| I-11 | PASS | Precommit failures cannot reach a prior generation. | Source and previous bytes checked across simulated EACCES, ENOSPC, EIO, EXDEV, EEXIST, ENOENT, and cancellation. |
| I-12 | PASS | Rename return defines commit. The result preserves known or uncertain publication. | Failed post-sync or release, simulated uncertain rename and real post-rename SIGKILL. Power loss untested. |
| I-13 | PASS | Reverse creation journal and lease check govern every cleanup deletion. | Replaced file, unexpected entry, lock replacement and injected cleanup failure. Suspicious remnants stay visible to operators. |
| I-14 | PASS | Non-recursive production cleanup and no deletion path for snapshots. | Orphan preserved while another operation publishes. Ambiguous state retains relevant names. |
| I-15 | PASS | Report only structural validation and comparison to a recorded inventory. | Test fixtures are synthetic. Native gates remain blocked or unexecuted. |
| I-16 | PASS | Reuse existing G2-B/R2 validators and error codes. | All 45 historical official tests rerun, plus G2-C scope, provenance, path, manifest and limit tests. |
