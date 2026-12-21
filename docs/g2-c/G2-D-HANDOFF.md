# G2-D handoff

Use `publishSnapshot(request)` from `src/store/snapshot-store.ts` to
validate, prepare, verify and publish a generation within one lease. Supply
canonical private `storeRoot` and completed `exportRoot`, the explicit demo
`projectId`, observed `sourceProducer` versions and an optional
`AbortSignal`. Confirm the upstream producer is quiescent beforehand.
G2-C derives Guardian and Node versions from the current package/runtime.
The caller supplies the verified Firebase CLI, Firestore and Java provenance.

`verifyPublishedSnapshot(storeRoot, snapshotId)` acquires and releases its
own lease. It checks the ID, layout, envelope, strict manifest and exact
streamed inventory. A missing generation yields `SNAPSHOT_MISSING`.
`scanExport` and `hashExport` are transaction helpers that require a
validated root and an appropriate caller-held lease when used with a store.
`copyExport` requires an exclusive journal-owned destination. Keep partial
preparation internal to the transaction. Avoid acquiring the lease and then
calling the convenience functions that acquire it again.

Use `acquireStoreLock(await openPrivateDirectory(storeRoot))` for an
additional internal operation that needs exclusivity. Release in a finally
path only when termination is confirmed and the lease is still owned.
`StoreLocked.state` distinguishes an occupied lease from an unconfirmed one.
A release failure can leave an empty directory or a preserved lock. Treat it
as an inspection case and retain prior generations.

Consume the [result contract](FAILURE-MODEL.md) to distinguish precommit I/O
or cancellation, known publication, incomplete sync, and an unknown
publication state. Retain the generated ID in any later result associated
with a visible commit. Existing stable Guardian codes apply, including
`STORE_LOCKED`, `IO_FAILED`, `CANCELLED`, `SNAPSHOT_MISSING`,
`INVENTORY_MISMATCH`, `MANIFEST_INVALID`, filesystem and path errors, and
the pinned Firebase metadata and version errors. Additional detail is
internal. It carries safe phase and reason values without filesystem paths.

For diagnostics, inspection can compare `.lock/owner`,
`staging/<operation ID>` and any known final ID. Confirm clients and upstream
writers are quiescent, then follow an owner-approved recovery procedure.
An unresolved staging is never a published candidate. Preserve it when
investigating, along with every visible generation.

Re-run official build, typecheck, the 45 G2-B/R2 tests and the G2-C suite.
Qualify actual Windows ACLs, reparse points, rename and antivirus contention,
macOS/APFS directory flush, dedicated Linux ext4 and Node 26 separately.
Native Firestore 1.23.0 Linux startup, real export, cold import, recovery
and full qualification remain BLOCKED on historical artifact access.
A qualified native drill still needs independent cold readback through the
pinned toolchain. Retain the source and published snapshots when preparing
any future disposable import copy. This handoff defines interfaces for a
subsequently authorized stage.
