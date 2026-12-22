# Security review

The threat model retains a canonical private workspace, trusted ancestors,
cooperating Guardian writers and an operator-authorized source. Production
credentials and Firebase project access are outside the workflow.
[Threat model](../architecture/THREAT-MODEL.md) · [G2-D security](../g2-d/SECURITY.md)

- No change to symlink, junction, device, Windows alias, special-file,
  inventory or manifest policies. Writable paths remain confined to
  exclusive disposable destinations and the existing store lease.
- The verified tree receives an additional observation at the final name.
  A mismatch preserves related artifacts and the lease. No cleanup or replay
  starts from the ambiguous branch.
- File data remains opaque. Manifest digests compare bytes against a trusted
  baseline. A mutually modified manifest and snapshot require independent
  provenance to detect. Hostile writers can still exceed what pathname
  checks establish between filesystem operations.
- The new phase is sanitized and carries no paths, owner token or raw errors.
  The staged content scan and archive member review cover secrets, package
  directories and logs. The owner performs an independent review before
  distribution beyond this handoff.
