# Failure model and result contract

| Result | Publication and required interpretation |
| --- | --- |
| `not-published` | No confirmed commit and the transaction either never obtained a lease or completed its precommit cleanup. A valid busy lease belongs to another transaction. The issue reports the failure phase. |
| `published` | Rename completed, the configured sync calls completed and the lease was released. The result contains the snapshot ID. |
| `published-durability-incomplete` | Rename completed and the lease was released. A required post-rename step failed or the platform has no directory sync path here. Inspect the returned ID. |
| `inspection-required` | Inspect `publication` and `durability` together. The result can carry a generated snapshot ID and a staging operation ID when known. An uncertain rename leaves the lease in place. A cleanup failure can leave staging with an otherwise released lease. |

`publication` is `not-published`, `published` or `unknown`.
`durability` is `confirmed`, `incomplete` or `unknown` within policy.
A rejected rename is classified as precommit only when the original staged
identity remains and the destination does not show that identity. The
unreconciled path keeps the lock and both names for manual inspection.

Recoverable precommit failures close file and directory handles. The reverse
creation journal removes only current entries whose identities match entries
created by this operation under verified parents. Removal of directories is
non-recursive. Unknown and replaced entries, nonempty directories and
unconfirmed locks remain for inspection. Previously published snapshots and
the source export remain intact. After successful rename Guardian never
attempts journal cleanup. Subsequent errors, including failure to release the
lease, cannot trigger rollback of a published generation.

An abort observed before rename yields `CANCELLED`. If cancellation
interrupts owner initialization, the incomplete lock yields
`STORE_LOCKED` with cause `CANCELLED`. Once rename is in flight it can
complete before a cancellation is observed. Postcommit housekeeping
continues through cancellation.

Simulated faults exercise API boundaries and selected syscall errors. SIGKILL
tests exercise actual termination of Guardian child processes with the OS
still running. Disk, power-loss and upstream Firebase process lifecycle
behavior require separate qualification. The operator needs independent
evidence of writer quiescence before any manual action on unresolved artifacts.
