# Windows qualification handoff

Use a disposable Windows NTFS workspace approved by the owner and the
official Firebase CLI 16.0.1, JDK 25 and Firestore Emulator 1.23.0. Authenticate
the JAR against the pinned artifact evidence before any native test. Use the
same Node 24 runtime for both baseline and G3. Record versions and filesystem.
[Prior Windows procedure](../g2-a/windows/REPRODUCTION.md)

1. Import the exact G3 commit into an isolated checkout. Run build, typecheck
   and the official suite. Account for every skipped POSIX fixture separately.
2. Run backup for completed, quiescent synthetic demo exports for two
   populations and one empty generation. In the incomplete durability case,
   inspect the reported snapshot ID and confirm the expected IO_FAILED/6
   and `publication: published`, `durability: incomplete`.
3. Verify each ID and prepare each copy into a new, private ASCII directory
   under `recovery/`. The path selected with `--destination=recovery/name`
   contains `export/` after successful preparation and lease release.
4. With separate native-run approval, cold import only those disposable
   copies into an isolated demo Firestore emulator. Read the two sentinel
   populations and expected empty dataset independently. Capture statuses
   and redacted output and reverify original generations.
5. Use the directed post-rename, lock and copy tests for the new phase.
   Record Unicode as a separate known open case. Preserve the NTFS
   directory-fsync failure as its own durability result and distinguish a
   process termination from power loss.
