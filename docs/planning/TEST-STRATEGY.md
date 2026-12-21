# Test strategy and release gates

Use `node:test`, temporary directories and synthetic data. Keep fast tests runnable without Java or Firebase credentials. Distinguish tests of Guardian's filesystem guarantees from real-emulator integration and from platform-specific crash semantics.

## Tests by layer

| Layer | Checks and passing evidence |
| --- | --- |
| Unit | CLI parsing, project ID restrictions, paths and config, manifest limits, duplicate entries and unsupported schema, deterministic inventory, redacted output, exit status mapping and lock ownership. Table-driven checks for Windows and POSIX path grammar, invalid IDs, and case and Unicode collisions. |
| Filesystem | Create two generations and check exact bytes. Detect changed, missing or unexpected files, malformed metadata and manifest, symlinks, link count anomalies and junctions. Test paths with spaces, read-only stores, permission errors, blocked renames and same-volume requirements. Inject I/O failures at write, flush and rename boundaries and test cleanup retries. |
| Process | Use a fake installed CLI fixture to record argv, cwd and the names of inherited environment variables. Verify rejection before spawn for unsafe config. Cover a nonzero exit, timeout, missing or incomplete output, cancellation and uncertain server-side export. Confirm bounded log capture and redaction, including upstream lines containing fake credentials. |
| Concurrency | Race two backup clients and verify the loser reports busy. Race verify/restore against backup and any future prune. Check that a stale lock and an unconfirmed export leave existing snapshots intact. Try restore into a parent with an existing target candidate. Validate dry-run invariance by comparing trees and confirming no child invocation or lock creation. |
| Real emulator | Launch a locally bound demo Firestore instance with pinned Node, Firebase CLI and Java and no Firebase login or cloud credentials. Make a synthetic write and read directly over loopback. Back up, update the document, and back up again. Verify both snapshots. Restore the older version to a new directory and compare its inventory. Cold-import it into a fresh emulator session and assert ID, fields, types and the older value, then confirm the prior snapshots and workdir were unchanged by restore. Both a real imported read and a valid manifest are required. |
| Recovery | Start with a verified generation, interrupt an export client and separately force-kill the Guardian test process before and after publication using deterministic checkpoints. Stop any test-owned emitter before asserting staging cleanup. Recover the earlier generation after tampering with the newest. Force interruption during copy and verify no ready restore is returned and no existing destination is overwritten. Compare hashes of retained snapshots. Kill only test-owned processes. |

Synthetic fixture writes must target the assigned loopback process and explicit demo ID. For real integration, run only Firestore with a minimal dedicated `firebase.json` and isolate HOME-equivalent config, cache and temp locations for child processes. Set deadlines on readiness checks, use an actual loopback write/read, select unique demo project IDs for parallel lanes and handle port races by bounded retry. After verified tooling is cached, test the workflow with production endpoints blocked. Test Unix SIGINT and SIGTERM separately from forced process termination, and exercise Windows console or process termination in a Windows lane. Report a skipped signal case as skipped.

## GitHub Actions proposal

- On pull requests and pushes, run lint/typecheck/build and unit/filesystem tests on `ubuntu-24.04`, `windows-2025` and `macos-15` with Node 24 and Node 26. Check availability on the target GitHub organization before adopting these labels. Record runner filesystem and architecture. [GitHub runner image inventory](https://github.com/actions/runner-images)
- Run the required integration matrix on those OS and Node pairs with `firebase-tools@16.0.1` and JDK 25. Set an integration timeout and retain only sanitized reports with tool versions, scenario results and exit codes. Cache verified emulator artifacts by OS, architecture and versions. Qualify each release filesystem separately if the hosted image differs from it. Use the secondary 15.40.0/JDK 21 pair in an exploratory job only.
- Install with a lockfile and a clean install. Pin actions by commit SHA and restrict untrusted PR jobs to read-only permissions and no secrets. Avoid executing fork code through `pull_request_target`. Suppress uploads of backups, credentials and raw upstream logs.
- Add a packed CLI smoke test before release, installing the generated package into a clean disposable prefix on each OS and checking its actual executable shim. Packing locally is sufficient for this check.

## Acceptance

All claimed matrix rows must exercise nonzero test counts, real export and document readback after cold import, and preserve the older generation after an injected failure. Treat startup failure, skipped import, upstream incompatibility and test timeout as distinct outcomes. Require repeatable tests for new deletion, scheduler or service behaviors before expanding the contract.

Benchmark export time, end-to-end restore-to-first-read time and peak disk usage with small and representative synthetic datasets. Record hardware, OS, versions and fixture size. Use the measurements to document space and recovery expectations after the prototype exists. G1 establishes no performance claims.
