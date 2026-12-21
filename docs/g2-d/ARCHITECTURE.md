# G2-D architecture

`bin.ts` owns stream errors and the signal-to-AbortSignal bridge.
`arguments.ts` bounds and parses the CLI grammar. `run.ts` retains the
synchronous help/version behavior and emits text or V1 JSON. `operations.ts`
validates CLI authorization, prepares requests and converts store outcomes to
sanitized results. Existing domain validators control config, manifest,
inventory and Firebase metadata.

| Command | Store mechanism |
| --- | --- |
| `backup` | Validates an explicitly declared source, then calls the G2-C `publishSnapshot` transaction. The transaction repeats live checks and owns staging, hashing, synchronization, rename and cleanup. |
| `list` | Holds one store lease, validates bounded names and the immediate published layout and manifest, and rechecks directory and manifest observations. It never enumerates the staging namespace. |
| `verify` | Calls `verifyPublishedSnapshot` directly. The public method owns its single lease and the compound verification/release diagnostic. An optional signal adds checks between directory entries and streaming chunks. |
| `restore` | Holds one lease from verification through copy, independent hashing, final integrity rechecks and prepared-copy exposure. It calls the same under-lease verification helper as the public API. |
| `doctor` and dry runs | Use bounded, read-only inspections. Candidate executables are observed through the local filesystem. |

Restore reserves the final directory using exclusive `mkdir`. Its
`.preparing` child holds the copy while work is in progress. The store reuses
G2-C's journal, tree walk and 64 KiB copying and hashing. After checking the
copy against the published manifest, the store rechecks source and copy
observations, vacancy and lease ownership. Same-parent rename exposes the
verified copy at `export/`. The operating contract reserves this directory
for cooperating operators and requires confirmed completion before use.

Published manifests remain V1. Producer fields retain the established
schema. CLI output documents how each producer field was obtained.
No runtime module contacts Firebase. The V1 envelope's version fields are
checked as input with the existing G2-B validator. The Firestore binary is
an opaque byte sequence. Independent internal consistency checks use the
trusted Guardian manifest.

The lifetime of a prepared copy is separate from snapshot publication.
Preparation syncs copied files and checks their content. Directory
durability and power-loss recovery of the preparation have not been
qualified. The store remains the authoritative snapshot location.
