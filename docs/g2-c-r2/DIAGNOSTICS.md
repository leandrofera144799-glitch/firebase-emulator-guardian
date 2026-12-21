# G2-C-R2 verification diagnostics

`verifyPublishedSnapshot(storeRoot, snapshotId)` returns the verified V1
manifest when verification and lease release both succeed. The verifier
checks only the published namespace under a validated private store root.

| Observation | Code | Exit code |
| --- | --- | --- |
| The ID is absent under a stable published parent, or the stable store has no published namespace | `SNAPSHOT_MISSING` | 3 |
| The generation lacks `manifest.json` in its verified layout | `MANIFEST_INVALID` | 3 |
| The generation lacks `export/`, or the validated export differs from the inventory | `INVENTORY_MISMATCH` | 3 |
| Firebase metadata is missing from an otherwise valid export layout | Existing `FIREBASE_METADATA_MISSING` or `FIREBASE_BINARY_METADATA_MISSING` | 3 |
| An entry is unsafe, its identity changes, or an observed entry disappears during verification | `UNSAFE_FILESYSTEM_ENTRY` | 2 |
| The store root is unavailable, or unexpected filesystem I/O fails | `IO_FAILED` | 6 |

The direct child lookup can establish absence after rechecking the parent
identity and metadata. An entry observed in the generation layout or export
scan is rechecked if it subsequently appears missing. These checks rely on
the existing private-root and cooperating-writer assumptions described in
the [G2-C security review](../g2-c/SECURITY.md).

`SnapshotVerificationReleaseError` is exported from the snapshot-store
module. It extends `StoreLocked` and is used when verification and release
both fail. The top-level `code` remains `STORE_LOCKED`, `exitCode` remains
`4`, and `state` is `unconfirmed`. The `verification` property contains
only the primary Guardian `code` and `exitCode`. Callers can branch on the
class or typed fields. The compound diagnostic retains these scalar fields
and discards underlying exceptions and traces.

A verification failure followed by a successful release retains its original
Guardian diagnostic. A successful verification followed by a release failure
still throws `StoreLocked('unconfirmed')`. A failed release requires inspection
under the existing [G2-C lock contract](../g2-c/LOCKING.md). Release is a single
attempt and recovery requires independent evidence of writer quiescence.
The CLI continues to implement help and version with the G2-B output contract.
