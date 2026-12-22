# Security review

- The final production source and original tests are byte-identical to G3.
  The review adds no lease expiry, automatic removal, retries, native
  execution or automatic replay. [Original safety model](../g3/RECOVERY-SAFETY-MATRIX.md)
- Quarantine in the new drill is test-only and applies to a fixture with
  recorded identity and exclusive ownership. The operator guide requires
  authorization, quiescence and independent evidence before a manual move.
  A matching digest alone cannot establish provenance or object identity.
- The unconfirmed cases preserve the original bytes, reservation and lock.
  The unknown lock entry is checked byte-for-byte. No third-party data
  belongs in the synthetic example or audit archive.
- Documented package contents permit the CLI, license, docs and synthetic
  setup. The tarball has no runtime dependencies, recovered reports,
  credentials or caches. Git and SHA-256 prove consistency of the delivered
  artifacts against their expected digests, with provenance dependent on
  the trusted owner channel.
- The paths between identity observations remain cooperative. Native
  filesystem durability and manipulation by non-cooperating writers remain
  separate qualification and threat boundaries.
