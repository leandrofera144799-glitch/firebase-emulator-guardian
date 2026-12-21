# Windows results matrix

Evidence labels are defined in [REPORT.md](REPORT.md). Status indicates the criterion in the first column; rows stating reported results are deliberately not represented as independently reproduced tests.

| Criterion | Status | Evidence | Detail |
|---|---|---|---|
| Reference commit and tree match remote | PASS | A | Exact reference and parent inspected. |
| Pinned Firestore JAR size and SHA-256 | PASS | F/A | Artifact and cached JAR compared to CLI's distribution pin. |
| Global Node export exits successfully | FAIL | R | Assertion after success message, exit -1073740791. |
| Portable Node export exits successfully | PASS | F+R | Empty and three populated snapshots present; exit 0 reported. |
| Three populated generations exported | PASS | F+R | Four files each, distinct payload hashes; no readback of generations 2/3 claimed. |
| Portable empty export | PASS | F+R | Two files; exit 0 reported. |
| Unicode import (U+03A9) | FAIL | F+R | Missing path with apparent `?` substitution; ASCII copy workaround. |
| ASCII import, cold generation-1 readback | PASS | F+R | Four files match original; two fixture reads reported. |
| Empty restore | PASS | F+R | Two files match copy; both HTTP 404 reported. |
| Forced shutdown after export completion | PASS | R | Only completed export; no mid-export interruption test. |
| Generation-1 recovery after forced shutdown | PASS | F+R | Four restored files match original; reads reported. |
| Historical SHA-256 integrity, populated snapshots | PASS | F/A | 12/12 entries match; no missing or extra files. |
| Empty snapshot final integrity (reported) | PASS | F+R | 2/2 current copy match; no historical empty manifest available. |
| Independent historical empty integrity | BLOCKED | F | No historical baseline found. |
| Final direct shutdown and four released ports | PASS | R | Exit 0 reported; not rechecked to infer historical state. |
| No orphan processes with pipeline/redirection (01/02) | FAIL | R | Java orphans reported; cause not established. |
| Direct execution shutdown control | PASS | R | Node and Java released according to report. |
| Global tool versions preserved | PASS | A+R | Current versions match reported originals; no global changes in audit. |
| 01 empty directory rejected explicitly | FAIL | F+R | Skipped import; both documents absent; HTTP 404 reported; exit not captured. |
| 02 missing JSON rejected explicitly | FAIL | F+R | Skipped import; both documents absent; HTTP 404 reported; exit -1 after Ctrl+C, orphan reported. |
| 03 invalid JSON rejected | PASS | F | Parser failure; recorded exit 2. STALE Firestore log excluded. |
| 04 missing binary rejected | PASS | F | Missing overall export metadata, recorded exit 1. |
| 05 corrupted binary rejected | PASS | F | Invalid record header, recorded exit 1. |
| 06 unknown emulator version rejected | FAIL | F | 999.0.0 accepted; both HTTP 200, generation 1; recorded clean exit 0. |
| Interrupted during export | NOT_RUN | — | Interruption was after completion. |
| Linux real recovery | BLOCKED | historical G2-A | Official JAR acquisition blocked in Linux lane. |
| macOS, dedicated ext4, cross-version, Node 26, secondary CLI/JDK | NOT_RUN | — | No qualification. |
| Definitive libuv/pipe root cause | BLOCKED | R | No controlled isolation of variables. |
| Exact firewall before/after delta | BLOCKED | R | Two restricted isolated-Java rule changes reported; no retained configuration diff. |
| NTFS-specific qualification | NOT_RUN | — | Windows runner confirmed, filesystem type not independently established in audit. |

Negative cases: **3 PASS, 3 FAIL**. A silent empty database or unknown-version acceptance is a failure of the required safe recovery semantics even if the CLI starts successfully.
