# Architecture

Build a TypeScript CLI on Node.js and delegate native data export and import to Firebase CLI. Keep a filesystem repository of append-only backup generations. The first supported dataset is the default database of the Firestore emulator in Native mode. See [compatibility](COMPATIBILITY.md).

```mermaid
flowchart LR
    A[Guardian CLI] --> B[Backup workflow]
    B --> C[Firebase CLI export to staging]
    C --> D[Local Firestore emulator]
    C --> E[Validate and hash export tree]
    E --> F[Publish new generation]
    F --> G[Verify and materialize disposable copy]
    G --> H[Firebase CLI import by operator]
```

## Module boundaries

| Module | Responsibility |
| --- | --- |
| CLI and configuration | Parse arguments and strict versioned JSON. Resolve paths and local project scope. Map typed errors to exit codes and human or JSON output. |
| Firebase CLI adapter | Resolve the installed `firebase-tools` npm package from the explicit workspace root. Invoke its resolved regular JavaScript entry point via `process.execPath` and an argument array with `shell: false`. Check the package version, operator-selected project and relevant config before export. Record observed versions only. Treat the upstream package as trusted executable code. |
| Snapshot repository | Validate canonical roots, acquire a coarse lock, manage hidden transaction directories and publish complete snapshots. List candidates by exact directory grammar. |
| Inventory and verification | Validate the export envelope for qualified CLI versions. Stream SHA-256 and sizes, reject unsafe filesystem entries and verify exact inventory. Treat Firestore payload bytes as opaque. |
| Workflows | Coordinate manual backup, verify, listing and restore. Follow with retention and periodic scheduling after the core passes the release gates. |

Use `node:util.parseArgs`, `node:fs/promises`, streams, `node:crypto`, `node:path`, `node:child_process` and `node:test`. Start with zero Guardian runtime npm dependencies. TypeScript and Node types are development dependencies. Keep Firebase CLI and Java as explicit workspace prerequisites, with no automatic installation. Use a lockfile and a clean-install CI workflow. [Node filesystem API](https://nodejs.org/docs/latest-v24.x/api/fs.html) · [Child process API](https://nodejs.org/docs/latest-v24.x/api/child_process.html)

## Repository and transactions

- Use a private canonical root with managed `snapshots/` and `staging/` directories on the same supported local filesystem. Reject links, junctions, overlapping source/destination roots, filesystem crossings and unknown root layouts. The root is owned by the current operator and shared only by cooperating Guardian processes.
- Generate a path-safe UTC timestamp plus random ID. Each final generation holds `manifest.json` and the upstream import tree at `export/`. The manifest schema records format version, snapshot ID, UTC completion timestamp, project ID, scope, exact Firebase CLI and emulator versions, Guardian version and an ordered inventory of relative file paths, byte lengths and SHA-256 digests. Inventory covers upstream metadata too. Require the exact set of regular files at verification. Reject invalid schemas, extra or missing files, and ambiguous or dangerous names. Checksum integrity and semantic importability are separate.
- Acquire the root lock before touching managed paths. Create an exclusive lock directory with an operation ID and minimal owner metadata. Every managed operation takes this lock in the MVP, including reads. A contention error is retryable. Never break a lock using age or PID alone. Missing owner metadata, PID reuse and a live Hub after its CLI caller exits are explicit recovery cases.
- Back up by exporting to a fresh path inside a unique staging directory with `--project`, `--config`, `--only firestore` and `--non-interactive`. A zero exit is necessary. Require the expected Firestore metadata and referenced regular files, then hash and flush the stable tree, write and flush the manifest, and rename the enclosing staged directory to its unique final snapshot ID. Validate pinned metadata shape and containment. Refuse mismatches and unsupported versions. Perform directory synchronization where supported. On platforms where a rename commits but a subsequent sync fails, report commit visibility and uncertain durability separately so retries can inspect the snapshot ID. A crash before publication leaves only staging residue. A crash after publication may leave a complete visible generation even if the caller received no success output. Never fall back to a visible cross-volume copy.
- Restore under a trusted destination parent outside the store. Verify and copy to a fresh private sibling staging directory, hash the destination during the copy, and publish to a generated destination name. The caller supplies the parent only. Existing candidates cause a conflict or a new generated ID. No overwrite mode. Do not publish a partially copied directory or return it as importable. Store and restore destination each have their own local rename boundary. Atomic visibility is a local-filesystem property, distinct from durability through power loss. Windows directory-handle limitations, antivirus locks and case rules need dedicated testing.
- A cancellation stops Guardian from publishing if it arrives before the commit boundary. A terminated CLI client may leave its export running in the upstream Hub. Retain the isolated path, mark the transaction uncertain and keep the store locked if the outcome cannot be confirmed. Do not reuse or delete the path until the operator confirms the affected emulator is stopped and the writer is quiescent. Doctor reports the lock ID and staging ID. The recovery runbook must direct the operator to confirm there are no Guardian clients in flight, stop the affected test emulator normally, and inspect the recorded staging and final IDs before moving the confirmed stale lock aside. Run list and verify once the store is unlocked. Preserve suspect staging for manual inspection. Never adopt it as a completed snapshot.
- In a later release, prune under the same lock with an exact candidate plan and live revalidation. Retain at least one verified generation and any pinned generations. Move each eligible generation to private trash on the same filesystem before attempting deletion. A partial cleanup can leave trash to remove later. Never prune the newest verified generation, unknown folders, failed staging or the store root.

## Process and integration trade-offs

Forward a normal cancel only to a child Guardian started, wait within a documented deadline and distinguish abort, timeout and upstream failure. Do not assume process groups, terminal signal cascades or POSIX kill semantics on Windows. In the MVP the operator owns the emulator process. Guardian never kills an existing emulator or infers success from stdout. Any future `watch` process serializes exports and stops scheduling after an uncertain failure. See [test strategy](../planning/TEST-STRATEGY.md). [Node signal events](https://nodejs.org/docs/latest-v24.x/api/process.html#signal-events)

| Alternative | Decision |
| --- | --- |
| Call Hub admin endpoints or read live emulator internals | Avoid. Internal paths and protocols introduce security and compatibility coupling. A narrow versioned check of the CLI-generated metadata is acceptable because publication fails closed on shape drift. |
| Use SDK reads and writes as the backup format | Defer indefinitely for this use case. Reconstructing Firestore semantics duplicates upstream work and makes production routing mistakes easier. SDKs or REST are appropriate for loopback test fixtures. |
| Replace the emulator or supervise the whole suite | Keep official runtime and normal developer startup. A supervisor would take on Windows process trees, signal ordering and unrelated application lifecycle. |
| Use a database, archive, deduplication or cloud backend for snapshots | Start with directories and a small manifest. This makes import and inspection straightforward and avoids archive extraction and credential handling. Copies cost disk space. Measure before adding storage formats. |
| Claim portable atomic no-replace against external writers | Scope publication to a private directory and cooperating processes. Node's portable rename API does not supply a portable hostile-writer no-replace guarantee for directory renames. |
