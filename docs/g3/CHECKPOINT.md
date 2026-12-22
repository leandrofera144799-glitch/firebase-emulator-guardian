# G3 continuity checkpoint

- Branch `guardian/g3-safe-recovery` starts at the verified PR #6 merge
  `748acbeffe2a4069a9b1b4fb6023386578b2400b`.
- Recovery confirmation is ready for independent review. Start with the
  [requirements](REQUIREMENTS-GAP-MATRIX.md), [test matrix](TEST-MATRIX.md)
  and [transfer checks](INDEPENDENT-AUDIT-HANDOFF.md).
- Review the new post-rename ambiguity result before using a prepared copy.
  Preserve artifacts and require owner review if the lease is retained.
- The [Windows handoff](WINDOWS-HANDOFF.md) gates further native validation.
  Linux native testing remains blocked at the official JAR. Public preview
  readiness, integration and G4 await separate authorization.
