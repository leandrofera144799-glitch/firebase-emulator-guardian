# Staging and publication

1. Validate distinct roots and take the store lease. Validate the source
   envelope and referenced binary through G2-B.
2. Scan the source with bounded depth, ASCII path validation, exact case
   rules, device checks and a file and byte budget. Create
   `staging/<operation ID>/export/` exclusively.
3. Copy regular files into exclusive destinations. Read in 64 KiB chunks,
   handle short writes, hash the source bytes as they are copied and sync
   each completed file. Recheck file and directory identities, sizes and
   observable modification stamps across the read.
4. Walk and independently hash the staged export. Compare its inventory
   with the copy-time inventory. Build the V1 manifest from that inventory,
   the explicit demo project, UTC completion time, a 64-bit random ID
   suffix, Guardian and Node versions, and supplied Firebase/Java
   provenance. Serialize compact UTF-8 JSON with a trailing newline.
5. Write and sync the manifest exclusively, reopen it through the bounded
   parser and revalidate the structure, exact file set, lengths and hashes.
   Sync directory entries from leaves to the staged generation, then sync
   both managed parents and the store root where supported.
6. Recheck the lease, verified identities and manifest, staging parent and
   case-insensitive destination vacancy. Check cancellation and rename the
   entire generation into `snapshots/` on the same filesystem.
7. A successful rename is the commit point. Sync both rename parents where
   supported, then release the lease. The generation remains visible after
   any later error.

Node's portable rename can replace an existing empty directory on POSIX.
Vacancy and rename run within the exclusive lease, under the private-root
premise. No other cooperating operation can create a conflicting name in that
interval. Exact and ASCII-case aliases are refused, including empty targets.
An EXDEV or other rename failure receives no visible-copy fallback.

Visibility, flush confirmation and recovery have separate boundaries. On
POSIX, failure to open, sync or close a directory before rename aborts the
transaction. A failure after rename leaves it published with confirmation
incomplete. The Windows implementation flushes regular files and explicitly
reports directory synchronization unavailable after publication. Windows
execution and semantics still require qualification. Successful sync calls
establish only the implemented policy on the observed filesystem. Linux
overlayfs testing supplies no power-cut, firmware or hardware guarantee.
