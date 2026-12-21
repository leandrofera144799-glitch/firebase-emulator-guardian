# Store locking

Each canonical store uses one coarse lease. Both publication and published
verification take it. Lock acquisition uses non-recursive `mkdir('.lock')`.
On success Guardian creates `owner` exclusively and writes one line with
128 random bits encoded in lowercase hex. It synchronizes the file and
closes the handle. The record contains no PID, absolute path, user identity
or payload. The generated token also identifies any corresponding staging.

An occupied directory with exactly one valid, ordinary owner file returns
`STORE_LOCKED`. An unavailable, malformed, incomplete or unfamiliar lock
also returns `STORE_LOCKED`, with an internal `lock-unconfirmed` diagnostic.
A racing observation may see the owner file before it is complete. The
contender backs off in either case. An ambiguous lock persists until an
authorized operator can establish quiescence and inspect it.

To release, the lease checks the root and lock directory identity and reads
the exact owner token through a bounded rooted read. It unlinks only its owner
file, then attempts non-recursive removal of the same directory. A lease has
one release attempt. Stale handles and replaced identities cannot authorize
deletion. A failure between unlink and rmdir can leave an empty lock. Failure
to confirm ownership or complete release requires inspection. PID reuse,
reboot, clock jumps and heartbeat timeouts cannot clear a lock.

This approach assumes one private root on a local filesystem with exclusive
directory creation and coherent directory entries. NFS, SMB, synchronized
folders and unqualified filesystems remain outside the validated lane.
Filesystem permissions and ACLs must exclude non-cooperating writers. Lock
metadata and lock deletion have no independent power-loss guarantee.
