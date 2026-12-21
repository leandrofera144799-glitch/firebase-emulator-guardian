# Failure scenarios

> Historical Linux spike scope (`aab4a3712d9f4cfaae5074f54f21bbcfd328879b`). The rows below record the original Linux execution and are preserved unchanged. For the subsequent Windows manual validation (including six adversarial import fixtures with 3 PASS / 3 FAIL, Unicode path failure, global Node export failure, and post-completion interruption recovery), see [Windows results matrix](windows/RESULTS.md) and [Windows report](windows/REPORT.md). Windows evidence does not clear the Linux recovery block.

A negative-control PASS means rejection was observed when expected. BLOCKED means a required prerequisite prevented the experiment. NOT_RUN means the check was outside this execution.

| Scenario | Status | Result or next probe |
| --- | --- | --- |
| Export with no running emulator | PASS | CLI exit 1 for the explicit demo project, no destination created. |
| Java 21 with Firebase CLI 16.0.1 | PASS | Startup exits 1 and explicitly requires Java 25 or above. |
| Official installer and JDK 25 startup | BLOCKED | Both fail acquiring the 1.23.0 JAR. Proxy denies the HTTPS CONNECT for its host. |
| Nonmatching official Cloud SDK JAR | PASS | Different digest and length. The harness refuses it before startup. |
| Valid export of an empty database | BLOCKED | Export before writing fixtures, cold-import it, expect both fixture IDs to return 404. |
| Empty directory and missing top-level metadata | BLOCKED | Probe them separately. A CLI that starts with empty data has not recovered the requested snapshot. |
| Malformed metadata and missing binary metadata | BLOCKED | Test loader behavior using disposable copies. |
| Corrupted binary metadata and unrecognized advertised version | BLOCKED | Capture exit and readback without repairing the source. An edited version label is a guard probe and cannot establish cross-version compatibility. |
| Destination with spaces and Unicode | BLOCKED | Positive path uses a space and accented export path plus a second Unicode restore path. |
| Controlled shutdown and force kill following a confirmed export | BLOCKED | Check exit/status, read the earlier generation, and compare both snapshot inventories. |
| Deterministic mid-export client interruption or mid-copy interruption | NOT_RUN | Requires working upstream and deterministic checkpoints. A forced kill after a completed export is a separate case. |
| Guardian publication, locks, symlink and junction rejection, dry run, disk-full injection, argument and log redaction tests for the final adapter | NOT_RUN | These are planned controls for product code. G2-A has no backup engine. |
| Cross-version import and Windows process termination | NOT_RUN | Run real platform and version-specific lanes. |
