# G2-B-R2 continuity checkpoint

- Review the local branch `guardian/g2-b-r2-contract-hardening`. Its parent is
  the original G2-B candidate `457cd7d94f4898dcccfe0ce137e86bf1a5067f33`,
  which descends directly from official main
  `4ca4d13bbb7f15debfcabc58f773715796fe808c`.
- Use the [individual findings](FINDINGS.md), [matrix](TEST-MATRIX.md) and
  [sanitized evidence](EVIDENCE.md) for independent G2-B-R3 revalidation.
  Reproduce from the incremental bundle on the exact parent, then run the
  official package scripts with the original locked toolchain.
- The [runtime contracts](../g2-b/CONTRACTS.md) cover JSON numeric spelling,
  own-property requirements and executable output failure behavior.
- Native Linux Firestore, real export, cold import, recovery and qualification
  are BLOCKED on Firestore Emulator 1.23.0. Windows, macOS and Node 26 were
  NOT_RUN in R2. The original G2-B and Windows G2-A-W evidence retain their
  recorded scope.
- Branch publication, integration and G2-C await explicit owner authorization.
