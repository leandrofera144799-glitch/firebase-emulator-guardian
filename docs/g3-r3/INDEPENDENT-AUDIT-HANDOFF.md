# Independent audit handoff

1. Authenticate transfer checksums, the frozen tarball and
   `FINAL-ARTIFACT-MANIFEST.tsv`. Match the direct parent with audited
   G3-R2 and verify Git object identity. Apply and reverse the full patch
   in a private disposable checkout and compare the trees.
2. Install locked dependencies offline, build, typecheck and run the
   official suite and `npm run test:preview`. Run I01–I27 from the existing
   G3-R2 scripts and V01–V18 using the [preserved account E harness](../../regression/g3-r3/audit/README.md).
   Keep origin and test counts separate.
3. Rebuild and pack using Node 24.22.3/npm 11.19.1. Compare the archive
   bytes against the frozen tarball. Verify packaged links and the full
   private-versus-candidate comparison. Run `npm run test:package`
   and the verified offline install using the actual POSIX shim.
4. Review the [owner's decisions](OWNER-DECISIONS.md), namespace
   observation, security intake checklist and [Windows protocol](WINDOWS-HANDOFF.md).
   Record physical results on the external digest-bound matrix.
