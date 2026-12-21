# Test matrix

Executed on Debian 13 x86-64, overlayfs, Node 24.22.3 and npm 11.19.1.
PASS records observed behavior. FAIL records a missed criterion. BLOCKED
records a missing prerequisite. NOT_RUN identifies an unexecuted lane.

| Check | Status | Evidence |
| --- | --- | --- |
| Official repository identity and initial checkout | PASS | Remote main and historical refs matched full SHAs. Starting branch tracked files were clean. Merge parents and tree matched. |
| Official build and typecheck | PASS | `npm run build` and `npm run typecheck` both succeeded. |
| Official suite on the untouched base | PASS | 45 passed, 0 failed and 0 skipped before edits. |
| Official suite on the candidate | PASS | 118 passed, 0 failed and 0 skipped. This includes the original 45 and 73 new cases. |
| R2 focused regressions | PASS | All 12 included in the 45. The focused re-run covers canonical numbers, exact objects and real closed pipes. |
| Compiled CLI smoke | PASS | Help and version 0.1.0 exit 0. Invalid arguments exit 2 with a sanitized diagnostic. Closed pipe paths and synchronous IO fallback are exercised separately. |
| Real contention and interruption | PASS | IPC-coordinated two- and five-process contention, simultaneous acquisition, two independent stores, and three SIGKILL barriers. |
| Filesystem and fault injection | PASS | Observable mutation, unsafe naming, links, FIFO, cardinality and size limits, short/incomplete state, failed syscall and phase evidence below. No physical resource exhaustion. |
| Synthetic fixture performance | PASS | 15 measured runs with elapsed phases, RSS and rejection costs. [Performance](PERFORMANCE.md) |
| Dependency metadata and integrity | PASS | Three existing lock entries match the committed values. All three cached tarballs match pinned digests. Full and production-only advisories both report zero. |
| New clean installation | NOT_RUN | The supplied locked installation matched and was reused. |
| Distribution | PASS | Dry-run package enumeration matched 21 files, including 18 compiled JavaScript files and executable CLI. |
| Historical manifests and scope | PASS | Canonical Git objects verified 13/13, 11/11 and 26/26. Consolidated coverage matched the 26 tracked paths in scope. R2 historical manifest also matched 15/15. |
| Diff, license and sensitive additions | PASS | Whitespace and tracked artifacts reviewed. MIT license, original tests, configuration and historical documentation are preserved. |
| Native Firestore Emulator 1.23.0 Linux | BLOCKED | Historical HTTP 403. No artifact reacquisition. |
| Real Linux export | BLOCKED | Requires the pinned native runtime. |
| Linux cold import | BLOCKED | Requires the pinned native runtime and independent readback. |
| Linux native recovery | BLOCKED | Requires a qualified native round trip. |
| Linux native qualification | BLOCKED | Native evidence remains unavailable. |
| Windows G2-C, macOS G2-C, dedicated ext4 and Node 26 | NOT_RUN | No dedicated runners in this execution. |
| Platform reparse points, network filesystems and power loss | NOT_RUN | Linux tests cover the trusted local workspace and terminate the tested Guardian process only. |

## G2-C cases in the official suite

| Case | Status |
| --- | --- |
| publishes only a complete generation with deterministic manifest and streaming hashes | PASS |
| serializes independent in-process store calls and reacquires after legitimate release | PASS |
| preserves an ambiguous lock: empty | PASS |
| preserves an ambiguous lock: corrupt | PASS |
| preserves an ambiguous lock: unknown entry | PASS |
| preserves an ambiguous lock: non-directory | PASS |
| a lease cannot remove a replaced lock or a different owner token | PASS |
| vacancy check preserves an existing empty exact destination | PASS |
| vacancy check preserves an existing case alias | PASS |
| precommit fault preserves source and prior publication: lock/EACCES | PASS |
| precommit fault preserves source and prior publication: stage/ENOSPC | PASS |
| precommit fault preserves source and prior publication: copy-chunk/EIO | PASS |
| precommit fault preserves source and prior publication: hash-chunk/EIO | PASS |
| precommit fault preserves source and prior publication: manifest/ENOSPC | PASS |
| precommit fault preserves source and prior publication: file-sync/EIO | PASS |
| precommit fault preserves source and prior publication: verify-chunk/ENOENT | PASS |
| precommit fault preserves source and prior publication: pre-sync/EIO | PASS |
| precommit fault preserves source and prior publication: pre-directory-sync/EIO | PASS |
| precommit fault preserves source and prior publication: before-rename/EACCES | PASS |
| failed owner write and cancellation during owner creation preserve the lock | PASS |
| cancellation before commit cleans owned staging and preserves the baseline | PASS |
| failed rename syscall preserves baseline and can be retried: EXDEV | PASS |
| failed rename syscall preserves baseline and can be retried: EEXIST | PASS |
| failed rename syscall preserves baseline and can be retried: ENOENT | PASS |
| failed rename syscall preserves baseline and can be retried: EACCES | PASS |
| uncertain rename result retains both the published generation and the lock | PASS |
| postcommit fault keeps the committed generation: after-rename | PASS |
| postcommit fault keeps the committed generation: post-directory-sync | PASS |
| postcommit fault keeps the committed generation: release | PASS |
| failed cleanup preserves staging for inspection while a new transaction can proceed | PASS |
| cleanup rejects a replaced file and preserves unexpected staging entries | PASS |
| rejects noncanonical, overlapping, case-aliased and unprivate roots | PASS |
| rejects a source or managed directory symlink before following it | PASS |
| rejects unsafe source entry: link | PASS |
| rejects unsafe source entry: hardlink | PASS |
| rejects unsafe source entry: FIFO | PASS |
| rejects unsafe source entry: reserved | PASS |
| rejects unsafe source entry: empty directory | PASS |
| rejects unsafe source entry: file/directory alias | PASS |
| rejects unsafe source entry: case alias | PASS |
| rejects unknown store layout and unexpected export top-level content | PASS |
| rejects absent metadata, unsupported versions and path traversal in envelopes | PASS |
| reads explicit provenance without invoking Java or accepting extra fields or accessors | PASS |
| rejects observable byte changes during copy-chunk | PASS |
| rejects observable byte changes during hash-chunk | PASS |
| rejects observable byte changes during verify-chunk | PASS |
| rejects observable byte changes during before-rename | PASS |
| incomplete staging and bytes changed before staged inventory are rejected | PASS |
| published verification detects: missing | PASS |
| published verification detects: additional | PASS |
| published verification detects: hash | PASS |
| published verification detects: size | PASS |
| published verification detects: unexpected directory | PASS |
| published verification detects: malformed manifest | PASS |
| published verification detects: oversized manifest | PASS |
| published verification detects: manifest id | PASS |
| published verification detects: manifest hash | PASS |
| published verification detects: noncanonical token | PASS |
| published lookup rejects absolute and traversal IDs and excludes staging | PASS |
| the tree walker enforces depth, segment length and aggregate byte limits before copying | PASS |
| the tree walker rejects the 10,001st file before copying | PASS |
| 2 independent processes contend while one holds the lock | PASS |
| 5 independent processes contend while one holds the lock | PASS |
| independent stores make progress simultaneously without touching each other | PASS |
| real process interruption at lock-metadata leaves inspectable state | PASS |
| real process interruption at before-rename leaves inspectable state | PASS |
| real process interruption at after-rename leaves inspectable state | PASS |
| simultaneous process starts produce one exclusive creator | PASS |
| a failed file read closes the streaming descriptor and preserves earlier data | PASS |
| failed staging mkdir and failed manifest writes clean only exclusively created entries | PASS |
| a staging operation ID collision preserves the existing stage and permits a different retry | PASS |
| cancellation after rename still confirms the committed generation | PASS |
| directory handle sync errors are observed before and after the actual rename | PASS |

## G2-B and R2 cases retained in the official suite

| Case | Status |
| --- | --- |
| F-02 closed stdout emits a single redacted I/O error on POSIX | PASS |
| F-02 closed stderr has no effect until the executable writes there on POSIX | PASS |
| F-02 both output pipes closed terminate on POSIX | PASS |
| F-02 unexpected synchronous failure in the executable is redacted | PASS |
| the configured executable prints help on stdout | PASS |
| the executable reports the package version | PASS |
| the built executable runs directly on POSIX | PASS |
| unknown and malformed invocations are rejected | PASS |
| future operational commands report invalid arguments | PASS |
| argument cardinality and UTF-8 byte length are bounded | PASS |
| error codes map to the G1 exit status categories | PASS |
| unexpected internal exceptions are redacted | PASS |
| schema v1 accepts explicit demo configuration | PASS |
| configuration rejects unknown keys, types, versions, aliases and overlapping targets | PASS |
| portable relative path grammar rejects ambiguous and unconfined names | PASS |
| path depth, segment and total length limits are enforced | PASS |
| configuration paths are anchored at the selected file directory | PASS |
| configuration rejects missing, invalid JSON, invalid UTF-8 and self-references | PASS |
| bounded reads accept the exact config limit and reject one extra byte | PASS |
| directories and multiply linked regular files are rejected as config inputs | PASS |
| directory links and junctions cannot redirect rooted reads | PASS |
| symbolic links to files are rejected | PASS |
| a special file is rejected before opening | PASS |
| pinned Windows-observed metadata shape parses with bounded UTF-8 JSON | PASS |
| malformed JSON and schema drift fail closed | PASS |
| unknown advertised CLI and emulator versions are independently rejected | PASS |
| unsafe references are rejected before filesystem access | PASS |
| empty root and payload without an envelope both fail with missing metadata | PASS |
| required binary metadata must be present, ordinary and nonempty | PASS |
| synthetic two-file envelope passes structure without decoding binary payload | PASS |
| manifest version 1 validates and round-trips from UTF-8 | PASS |
| manifest rejects unsupported schema, scope and noncanonical fields | PASS |
| manifest requires both nonempty metadata entries and the exact qualified root layout | PASS |
| manifest bounds decoder input and handles JSON errors | PASS |
| inventory rejects invalid fields, digest, order and ambiguous paths | PASS |
| inventory enforces aggregate size and file count | PASS |
| exact inventory comparison catches missing, extra, wrong names, sizes and digests | PASS |
| F-01 config rejects numeric spellings other than schema version token 1 | PASS |
| F-01 manifest rejects a rounded schema version and decimal or exponent aliases | PASS |
| F-01 nested inventory byte tokens must be safe canonical integers | PASS |
| F-01 accepts canonical 0, 1 and 7 with escaped keys and numeric-looking strings | PASS |
| F-01 retains JSON duplicate, UTF-8 and depth checks and opt-in integer policy | PASS |
| F-03 exact manifest shape includes enumerable, hidden and symbol properties | PASS |
| F-03 rejects expected and unexpected accessors without running getters | PASS |
| F-03 shared validators accept normal config and Firebase data and reject extras | PASS |
