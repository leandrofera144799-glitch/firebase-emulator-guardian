# Checkpoint

- Stage G2-A, historical Linux spike commit `aab4a3712d9f4cfaae5074f54f21bbcfd328879b` (branch `guardian/g2-a-compatibility-spike`), extended by G2-A-W Windows validation commit `3ef3eabb121948f3bf5a1109fe1d5bdd8b7ba4cd` and G2-A-R1 manifest verification fixes.
- Fetched main and PR #1 merge `2797832f76e4c63a6bdc43e1191803668d350888`.
- Preserved G1 commit `69b83a06594143262feb92a05c2a8c05e24a05ae` as the merge's second parent. All 13 G1 files are present and the six required design and planning documents were read before the spike.
- Linux spike status: toolchain, no-emulator and wrong-Java preflight complete; exact Firestore distribution remains blocked by egress; known-distinct JAR rejected. For the subsequent Windows manual validation, see [G2-A-W Windows report](windows/REPORT.md).
- **Manifest verification (historical vs. current revision):** Do not run `sha256sum -c docs/g2-a/MANIFEST-SHA256.txt` against a later working tree; later commits legitimately updated G2-A documents and Windows checkouts (`core.autocrlf=true`) translate LF blobs to CRLF. Verify all manifests against raw Git blob bytes using [`scripts/verify_manifest.py`](scripts/verify_manifest.py) (see [MANIFEST-VERIFICATION.md](MANIFEST-VERIFICATION.md)):
  - Historical G2-A Linux manifest ([MANIFEST-SHA256.txt](MANIFEST-SHA256.txt), 13 entries, preserved byte-for-byte): verify with `--target-rev aab4a3712d9f4cfaae5074f54f21bbcfd328879b`.
  - Historical G2-A-W Windows manifest ([windows/MANIFEST-SHA256.txt](windows/MANIFEST-SHA256.txt), 11 entries, preserved byte-for-byte): verify with `--target-rev 3ef3eabb121948f3bf5a1109fe1d5bdd8b7ba4cd`.
  - Current consolidated G2-A/G2-A-W manifest ([MANIFEST-CONSOLIDATED-SHA256.txt](MANIFEST-CONSOLIDATED-SHA256.txt), excluding itself): verify with `--target-rev HEAD`.
- The external bundle and its companion metadata record the final commit, base prerequisite, size and SHA-256. Verify the incremental bundle from a checkout containing the base. The repo manifests and outer bundle checksum cover different scopes.
- Resume from the [local reproduction procedure](EXPORT-IMPORT-VALIDATION.md). Await owner approval for G2-B.
