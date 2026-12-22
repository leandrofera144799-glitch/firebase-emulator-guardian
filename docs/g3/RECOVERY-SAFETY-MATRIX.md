# Recovery safety matrix

| Observed outcome | Meaning | Review action |
| --- | --- | --- |
| Prepared, lease released, exit 0 | Digest-checked copy stayed linked to the expected final namespace through confirmation | Use the disposable import copy only in an authorized native drill |
| Not prepared, primary failure, release confirmed | Known pre-rename failure with no confirmed preparation | Inspect any reported cleanup issue before a fresh attempt |
| Unknown, inspection required, retained lease, exit 6 | Rename or final namespace confirmation is ambiguous | Preserve the reservation, store and lease. Stop and coordinate owner review |
| Prepared, inspection required, unconfirmed release, exit 4 | Copy checks completed; lease release could not be confirmed | Hold the copy and lock state for review |
| Process terminated before completion | Exit or JSON evidence can be absent; reservation and lease may remain | Inspect both roots without replay; preserve evidence |
| Windows backup publishes with incomplete durability | Published ID is available with IO_FAILED/6 and incomplete durability | Verify that ID and retain the historical limitation |

The confirmation pass reuses the verified tree and does not read payload
bytes a fourth time. Its guarantees assume a private, trusted root and
cooperating writers. Verified preparation, directory persistence through
power loss and successful native cold import remain separate findings.
