# G2-C technical report

G2-C implements the internal completed-export snapshot store. It serializes
cooperating operations, copies and verifies an isolated stage, and publishes
one versioned generation through same-filesystem rename. The store returns
distinct precommit, postcommit and uncertain outcomes. Publication and
verification keep the manifest and pinned Firebase envelope contracts
established by G2-B and R2.

## Verified environment and base

The dedicated Cloud checkout ran Debian GNU/Linux 13, Linux x86-64,
overlayfs, Bash, Node.js 24.22.3, npm 11.19.1, Python 3.12.14 and Git 2.56.1.
Test tools were Node's runner and IPC, Python anonymous pipes, POSIX process
signals and `mkfifo`. The Cloud network policy restricted egress to the
configured package-manager preset. Existing GitHub and npm endpoints
served read-only checks. There was no installation. Available development
packages and cached registry tarballs matched the original lockfile.

Remote main, its tree and both parents were matched before implementation.
The two historic remote branches were checked and the tracked checkout was
clean when the candidate branch was created. The historical Linux and
Windows manifests matched 13/13 and 11/11 canonical objects. The
consolidated manifest matched 26/26 with exact coverage of its historical
directory. The R2 manifest separately matched 15/15 objects at its own
revision. The external G2-B-R3 handoff was unavailable in this repository.
The supplied R3 conclusions informed the contract review. Test results
reported here were executed independently in this checkout.

## Technical conclusion

The Linux overlayfs structural candidate is ready for independent review.
See the [test matrix](TEST-MATRIX.md) for official command outcomes and the
[performance report](PERFORMANCE.md) for measured fixture costs. The
[security review](SECURITY.md) defines the trust boundary for local roots,
observable race detection and manual inspection. The
[invariant matrix](INVARIANTS.md) traces the required claims to tests.

Native Firestore Linux 1.23.0, real export, cold import, recovery, and
native qualification remain BLOCKED on the historical HTTP 403. No native
runtime was used in this run. Windows, macOS, dedicated ext4, Node 26 and
power-loss qualification remain NOT_RUN. The internal protocol and
remaining platform gates are recorded in the [G2-D handoff](G2-D-HANDOFF.md).
