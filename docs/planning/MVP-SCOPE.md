# MVP scope

Enable a developer running the official Firestore emulator to save two generations, verify either one, survive an interrupted third backup, and start a disposable session from the chosen generation with known fixture records.

## Required

- Manual, versioned exports via the official CLI with an explicit demo project, default Firestore database and a qualified toolchain.
- A SHA-256 manifest, exact inventory verification, atomic publication on supported local filesystems, a coarse exclusive lock, and a safe diagnostic procedure for incomplete transactions.
- List and verify completed copies. Restore by materializing a new verified import directory and show the next Firebase command. Preserve the original snapshot and working export throughout.
- Minimal config, `doctor`, dry-run for write operations, stable exit codes and machine-readable output. Document synthetic test data, data sensitivity and safe CI usage.
- Repeatable tests on Windows, Linux and macOS with real import and document readback. Compatibility claims start after the [release gates](TEST-STRATEGY.md) pass.

## Feasibility and sequencing

| Capability | Feasibility and decision |
| --- | --- |
| Manual backup and versioned history | Feasible through native export into a new directory per attempt. MVP. |
| Automatic and periodic backups | Feasible while emulators are running. Existing OS schedulers or CI can invoke the manual command. A built-in foreground `watch` is later work and must avoid overlap and surface missed checkpoints. |
| SHA-256 manifests and corruption detection | Feasible for file drift from a trusted inventory. MVP. Actual import success and integrity are separate checks. |
| Atomic writes and incomplete backup protection | Feasible for publication to a unique name on a qualified local filesystem. MVP stages before promotion. Power-loss durability and unsafe shared roots are separate limits. |
| Crash recovery and non-destructive restore | Feasible using the newest healthy published generation or an older one. MVP prepares a new import folder. Recovery of data never exported and in-place repair are outside scope. |
| Retention | Feasible with age/count policies, pins, a stable plan, last-good protection and trash-first deletion. Defer automatic deletion. |
| Concurrent operations | Feasible for Guardian clients sharing a canonical store and respecting the lock. MVP. Processes writing to the live emulator remain independent. |
| Dry run, diagnostics and structured logs | Feasible with nonmutating validation and stable machine-readable output. MVP. Limit previews to available local evidence. |
| CI and cross-platform operation | Feasible with pinned Node, Java and Firebase CLI, OS-specific tests and an explicit filesystem policy. MVP requires demonstrated support. |
| Data and credential exposure controls | Feasible through local-only operation, private storage and redaction. MVP. Users requiring encrypted backups must use a separately managed encrypted volume or storage tool. |

Also defer network-backed storage, compression and deduplication, wildcard compatibility, production Firebase operations, automatic emulator supervision, and additional services until real workflows justify them. The docs should disclose that a file-perfect snapshot cannot prove that all expected records were exported.
