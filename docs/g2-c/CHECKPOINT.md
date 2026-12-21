# G2-C checkpoint

- Repository `leandrofera144799-glitch/firebase-emulator-guardian`.
- Official PR #3 merge `ab02ec5a8f42f67dedc5746d4bc64dd4f3a6a7df`.
  Tree `d03937792c8e69367632d48a8e349f70fa8a5ff8`.
  Parents `4ca4d13bbb7f15debfcabc58f773715796fe808c` and
  `49a8ed2d450c80445ac0ed9a9b8ab14e7335774a`.
- The remote historical branches resolve to
  `457cd7d94f4898dcccfe0ce137e86bf1a5067f33` and
  `49a8ed2d450c80445ac0ed9a9b8ab14e7335774a`.
- Candidate branch `guardian/g2-c-safe-snapshot-store` was created from the
  exact merge and a clean tracked checkout. The delivery records the candidate
  commit, bundle reference, byte size and digest.
- Verify the [test matrix](TEST-MATRIX.md), [invariants](INVARIANTS.md), and
  [G2-D handoff](G2-D-HANDOFF.md) on an independent checkout. Re-run the
  historical manifests from their designated Git blobs and use the G2-C
  checksum list for the candidate files.
- Carry forward the native Linux BLOCKED and Windows, macOS and Node 26
  NOT_RUN lanes. Separate owner authorization governs publication, integration
  and subsequent implementation.
