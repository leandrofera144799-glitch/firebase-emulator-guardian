# G2-B continuity checkpoint

- Review branch `guardian/g2-b-cli-foundation`, based on PR #2 merge
  `4ca4d13bbb7f15debfcabc58f773715796fe808c`. The local branch and incremental
  bundle are submitted for owner review.
- Start with the [test matrix](TEST-MATRIX.md), [contracts](CONTRACTS.md) and
  [technical report](REPORT.md). Use the root README for the clean-install,
  build and smoke commands.
- The native Linux lane is **BLOCKED** on official Firestore Emulator 1.23.0
  acquisition (HTTP 403). When authorized and the official artifact is
  available, authenticate the distribution URL, size and digest against the
  pinned Firebase CLI and run the [native drill](../g2-a/EXPORT-IMPORT-VALIDATION.md).
  A real export and cold read of both fixture documents are prerequisites for
  qualifying a native adapter. Reuse the existing Windows evidence only within
  its recorded scope.
- Following owner authorization, bind the G2-C repository and process tests to
  the module boundaries in the report. Exercise interruptions during export,
  separately from the historical Windows post-export recovery test.
- Approval to review this branch leaves G2-C and all publication steps
  pending separate owner authorization.
