# Open-source evaluation

The public GitHub repository records for restic, fs-extra, Ajv and fast-check
were available and active at review time. npm metadata supplied the package
licenses, versions and direct dependency counts. These were evaluations of
interfaces and maintenance surface. No third-party implementation was
installed or benchmarked for G3.

| Candidate | Fit and trade-off | Decision |
| --- | --- | --- |
| restic, BSD-2-Clause | Mature stored-data checks and recovery workflows. A separate Go CLI and restic repository would introduce an additional storage format and another runtime prerequisite. Its verify-before-use practice is already reflected in Guardian. [GitHub](https://github.com/restic/restic) | Reuse the workflow principle; keep native Firestore export files in the trusted local store |
| SQLite, public domain | Transactional journaling is suited to SQLite data; Guardian must publish an ordinary directory of opaque files. An embedded catalog or database would add recovery and coordination work and would not certify directory durability. [GitHub](https://github.com/sqlite/sqlite) | Keep exclusive reservation, file sync, explicit inspection and qualified rename |
| fs-extra 11.4.1, MIT | Generic copy conveniences with three direct runtime dependencies. They do not provide Guardian's inventory lock, observation or partial-write policy. [GitHub](https://github.com/jprichardson/node-fs-extra) | Keep existing Node file handles and chunked copier |
| Ajv 8.20.0, MIT | Mature schema checker, four direct dependencies. Guardian already checks original numeric tokens, exact object shape, file bounds and the inventory constraints and needs the established diagnostics. [GitHub](https://github.com/ajv-validator/ajv) | Keep manifest validation and its existing regressions |
| fast-check 5.0.1, MIT | Seeded exploration and shrinking would help broad combinatorial inputs, with one direct dependency. The identified defect is a small set of side-effect boundaries with deterministic fixtures. [GitHub](https://github.com/dubzzz/fast-check) | Keep node:test and a targeted child-process preload |
| Node built-ins | Existing node:test, fs/promises and streaming hash implementation fit the current behavior. Directory observations add work proportional to files and directories without increasing payload bytes. [Node test runner](https://nodejs.org/docs/latest-v24.x/api/test.html) | Reuse; zero dependency additions |

Installed Guardian advisories were zero at execution time. Portability of
the new confirmation behavior still requires a Windows and macOS run.
Measured G3 filesystem operations and timings are in the
[performance comparison](PERFORMANCE-COMPARISON.md).
