# Architecture decisions

1. **Confirm the final destination while holding the lease.** The existing
   independent SHA-256 pass remains on the staged copy. After rename, the
   reservation must contain exactly the expected export child. Rebase the
   verified file and directory observations onto that name and confirm the
   reservation and export root remain stable before marking prepared.
2. **Scope the rename exception to the moved directory.** A rename can change
   that directory's ctime. Its identity, mode, link count, size and mtime still
   match the prior observation. Descendant ctime checks and all original
   verification comparisons keep their existing rules.
3. **Treat an unconfirmed exposed copy as ambiguous.** The new
   `confirm-exposure` phase reuses `inspection-required`, `preparation: unknown`,
   `integrity: unconfirmed` and `lock: retained`. The top-level code is
   `IO_FAILED/6`. Preserve the reservation and lease for owner inspection.
   A completed rename enters confirmation even if cancellation then arrives.
4. **Keep the format and interfaces stable.** No manifest or option change.
   An ordinary success still indicates a verified copy and released lease.
   Text and JSON share the outcome. The new issue phase may appear in either
   representation. There is no automatic replay.
5. **Keep file and durability responsibilities separate.** The copy pipeline
   streams in 64 KiB chunks and syncs written files. Exposure confirmation
   is a live filesystem observation. Backup's stricter publication policy
   continues to report incomplete directory durability with IO_FAILED/6 and
   the published snapshot ID. See [historical failure model](../g2-d/FAILURE-MODEL.md).
