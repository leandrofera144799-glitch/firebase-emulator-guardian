# Checkpoint

- Stage G2-A, branch `guardian/g2-a-compatibility-spike`.
- Fetched main and PR #1 merge `2797832f76e4c63a6bdc43e1191803668d350888`.
- Preserved G1 commit `69b83a06594143262feb92a05c2a8c05e24a05ae` as the merge's second parent. All 13 G1 files are present and the six required design and planning documents were read before the spike.
- Toolchain, no-emulator and wrong-Java preflight complete. Exact Firestore distribution is blocked by egress. Known-distinct JAR rejected.
- Use [MANIFEST-SHA256.txt](MANIFEST-SHA256.txt) from the repository root with `sha256sum -c docs/g2-a/MANIFEST-SHA256.txt`. The manifest inventories the G2-A files and excludes itself.
- The external bundle and its companion metadata record the final commit, base prerequisite, size and SHA-256. Verify the incremental bundle from a checkout containing the base. The repo manifest and outer bundle checksum cover different scopes.
- Resume from the [local reproduction procedure](EXPORT-IMPORT-VALIDATION.md). Await owner approval for G2-B.
