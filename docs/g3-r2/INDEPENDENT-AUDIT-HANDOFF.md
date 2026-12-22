# Independent audit handoff

1. Verify the exact SHA-256 transfer manifest, Git bundle prerequisite,
   parent, tree and author/committer metadata. Test patch application and
   reversal against G3-R1 in a disposable checkout.
2. Build with the pinned lockfile. Run `npm test`, `npm run test:preview`,
   `npm run test:package` and `npm run typecheck`. Verify the 147 records
   using `bash regression/g3-r1/verify-history.sh`. Compare distributions
   against the base. Only the Guardian version grammar should differ.
3. Replay I01–I27 from the preserved account E copy. The offline command
   and case inventory are in `regression/g3-r2/audit/`. Resolve the
   [ratification](HISTORICAL-EVIDENCE-RATIFICATION.md) and verify the
   guarded [lease procedure](LEASE-RECOVERY-PROCEDURE.md).
4. Check documentation links against the exact artifact with
   `python3 regression/g3-r2/check-packed-links.py <tarball>`. Verify the
   installed CLI and manifest version and an old stable version fixture.
5. The [Windows handoff](WINDOWS-HANDOFF.md) uses the same final tarball.
   Keep publication and support decisions with the owner.
