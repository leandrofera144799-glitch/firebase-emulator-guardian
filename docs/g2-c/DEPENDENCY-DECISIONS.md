# Dependency decisions

Existing locked development dependencies are `@types/node@24.19.5` (MIT),
`typescript@5.9.3` (Apache-2.0) and transitive
`undici-types@7.24.6` (MIT). The committed package and lockfile retain
their original bytes. The three installed lock entries were matched against
the source lock, and the three existing registry-cache tarballs matched their
SHA-512 integrity values. Guardian keeps zero runtime npm dependencies.

| Alternative | Assessment and decision |
| --- | --- |
| Node 24 filesystem, crypto and tests | Maintained runtime with no new transitives. Exclusive `mkdir`, `wx`, bounded file-handle reads, SHA-256, explicit file and directory sync, and `opendir` supply the required primitives. `node:test`, module mocks and child IPC support fault and process tests. Platform-specific sync, ACL and rename behavior still need qualification. Adopt these APIs. [Filesystem](https://nodejs.org/docs/latest-v24.x/api/fs.html) · [Crypto](https://nodejs.org/docs/latest-v24.x/api/crypto.html) · [Tests](https://nodejs.org/docs/latest-v24.x/api/test.html) · [IPC](https://nodejs.org/docs/latest-v24.x/api/child_process.html) |
| proper-lockfile 4.1.2 | MIT, mature directory-based design with three direct dependencies (`graceful-fs`, `retry`, `signal-exit`). npm dates this release to 2021. Periodic mtime updates add I/O and the stale-lock policy conflicts with conservative ambiguity handling. Adopt the exclusive mkdir primitive and explicit owner check supplied directly by Node. [Package](https://www.npmjs.com/package/proper-lockfile/v/4.1.2) |
| write-file-atomic 7.0.1 | ISC, one direct dependency (`signal-exit`), maintained package family. Useful for writing a replacement file through rename and supports file fsync. Snapshot publication needs verified directory generations, preservation of every existing ID and synchronization of both rename parents. The manifest can use direct exclusive creation inside isolated staging. [Package](https://www.npmjs.com/package/write-file-atomic/v/7.0.1) |
| readdirp 5.0.0 | MIT, no direct dependencies. Maintained streaming traversal with depth controls. Guardian still needs per-entry device, identity, portability, alias and post-read checks. Native `opendir` provides bounded iteration without an extra wrapper. [Package](https://www.npmjs.com/package/readdirp/v/5.0.0) |
| OS-specific no-replace and advisory locks | Linux `renameat2(RENAME_NOREPLACE)` and `flock` have different interruption and platform behavior from Windows APIs. Node's portable interfaces lack a shared directory no-replace flag and lock-handle contract. No platform-specific addon or external command was adopted. [Linux rename](https://man7.org/linux/man-pages/man2/rename.2.html) · [Linux flock](https://man7.org/linux/man-pages/man2/flock.2.html) |
| restic and native Firebase tools | restic (BSD-2-Clause) provides mature backup verification ideas but introduces a different storage format and executable. Firebase CLI (Apache-2.0) is the upstream producer external to this stage. G2-C preserves its bytes and reuses the pinned G2-B envelope parser. [G2-A evaluation](../g2-a/OPEN-SOURCE-EVALUATION.md) |

No external package source was copied. Registry metadata and documentation
were read over the existing network policy. The installed Node and dev
packages were reused. No installation, dependency update or registry change
was needed. Full and production-only advisory queries both reported zero at
the time of this run.
