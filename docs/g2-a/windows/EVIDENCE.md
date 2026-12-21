# Sanitized evidence review

The inventory lists 22 negative-log files, seven run-root files and the npm audit JSON (30 sources total). Only filenames/aliases, size, digests and handling classifications are published. Original sources remain local. Fixture paths and user paths are omitted. No raw log or document payload is published.

| Evidence | Verified observation | Caveat |
|---|---|---|
| Three historical snapshot CSVs | 4/4 files each matched recomputed SHA-256, including binary metadata and payload. | CSV paths contain private paths and lossy Unicode; comparison uses relative suffixes. |
| Portable empty snapshot and ASCII copy | Two identical files; valid export JSON declares CLI 16.0.1, Firestore 1.23.0. | No historical empty manifest; owner reports final integrity. |
| ASCII and post-interruption populated copies | 4/4 each match snapshot 1. | Byte equality is not evidence of successful runtime readback by itself. |
| Unicode import failure log | Overall metadata parse failed because file path displayed `?`; actual restore directory contains U+03A9. | No definitive encoding-layer diagnosis. |
| 01 and 02 fixture directories | 01 has no files; 02 lacks top-level JSON but retains three binary files. Separate Firestore logs show both sentinel documents not found. | CLI stdout files are byte-identical; cannot treat them as independent runs. HTTP 404 reported, not captured in separate query traces. 01 exit unknown. |
| 02 result record | FAIL, exit -1, ports released. | Exit after Ctrl+C per owner; orphan identification/cleanup not independently logged here. Empty stderr file is not proof of no failure. |
| 03 console, Firebase debug, result record | Invalid JSON fixture; parser SyntaxError; result PASS, exit 2. | `03-invalid-json-firestore-STALE-from-control.log` is explicitly stale and excluded; hash retained solely for traceability. |
| 04 console, Firestore log, result | Overall export metadata missing; file-not-found exception; PASS, exit 1. | Rejection, not a successful recovery. |
| 05 console, Firestore log, result | Invalid record header; PASS, exit 1. | Rejection, not a successful recovery. |
| 06 fixture, start/query/shutdown records | Declared Firestore version 999.0.0; both query captures contain actual HTTP_CODE 200 and generation 1; clean shutdown recorded, exit 0. | The version is a modified metadata declaration, not an actual cross-version export. |
| Rolling root Firestore debug log | Retained hash. | No reliable attribution to a particular test; excluded. |

The inventory hashes the exact source bytes, not fabricated excerpts. The snapshot CSV lists 22 passing comparisons (12 historical populated entries, 2 current empty-copy entries, 8 current populated-copy entries) plus 2 global-empty observations without baseline. Current comparisons are not independent historical attestations. All raw inputs were read-only.
