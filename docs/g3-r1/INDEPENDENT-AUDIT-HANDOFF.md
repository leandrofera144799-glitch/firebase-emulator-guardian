# Independent audit handoff

1. Authenticate the external SHA-256 manifest and compare the supplied
   artifact inventory, author, committer, candidate tree and direct parent.
   Import the bundle in a disposable checkout on
   `3b8943e6be77198c54b5af4928a8d4998bf4a508`.
2. Apply the full patch on the same base with `git apply --index --binary`
   and compare `git write-tree` to the candidate. Reverse the patch in that
   disposable checkout and compare to the base. Verify both Git and source
   manifests. [Historical revisions](../g3/INDEPENDENT-AUDIT-HANDOFF.md)
3. Run `npm ci --ignore-scripts`, `npm run typecheck`, `npm test`,
   `npm run test:preview` and `npm run test:package`. Separate official,
   recovered G2-E-R1, producer drills and independent audit results.
4. Decide whether the replacement coverage in the
   [regression map](REGRESSION-COVERAGE-MATRIX.md) satisfies the acceptance
   gate for the unavailable historical 56. Record explicit approval
   or remaining case-level gaps.
5. Review the [lease procedure](LEASE-RECOVERY-PROCEDURE.md), transport repair,
   publication hold and compatibility gaps. Verify the private report
   channel with the owner before launch.
