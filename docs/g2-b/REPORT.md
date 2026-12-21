# G2-B technical report

G2-B implements the standalone TypeScript foundation of Firebase Emulator
Guardian. The package is private during development and uses the existing MIT
license. The executable implements help, version and fail-closed argument
handling. The internal APIs cover the explicit demo configuration, the
pinned Firebase export envelope, bounded rooted reads and the versioned
snapshot manifest and inventory.

## Architecture decisions

| Area | Decision |
| --- | --- |
| CLI | A small executable calls a testable runner. Node's `parseArgs` parses help and version, and the runner maps typed errors to sanitized stderr and exit status. The package metadata supplies the version. |
| Configuration | Config v1 has an explicit project ID and two paths based at the config file's directory. References stay inside that directory. A config in a trusted common parent supports separate project and store subdirectories. This adopts the stricter G2-B containment requirement for the G1 example. |
| Domain | Separate types and validators define stable error codes, input limits, portable relative paths, producer metadata and deterministic inventory comparison. Version 1 starts with the default Firestore database in Native mode. |
| Filesystem | Bounded, read-only file access checks regular files under a canonical owner-controlled root. Special files, links, junctions detectable through Node, multiple hard links and device-ID changes are rejected. The observed Windows cases motivated conservative ASCII references for the initial grammar. |
| Firebase | A single adapter module interprets the pinned JSON envelope and checks the binary metadata reference. The two-file shape is structurally admissible. Nonempty Firestore bytes remain opaque. Linux native qualification stays BLOCKED while the required artifact is unavailable. |

The [G1 threat model](../architecture/THREAT-MODEL.md) defines ownership and
credential boundaries. The [Windows requirements](../g2-a/windows/REQUIREMENTS.md)
drive explicit failure for missing metadata and versions outside the pin.
Windows previously reported success text followed by a failing process,
an import path failure with Unicode and recovery after interruption following
a completed export. The first two observations justify testing process status
and paths explicitly. The interruption evidence ends at the post-completion
boundary.

## Dependencies and ecosystem review

The lockfile records three development packages with registry integrity
digests and zero runtime dependencies. Sizes below are npm's unpacked
metadata, in bytes. The packages are JavaScript tools or declarations with
no native addons.

| Package | Version | License | Unpacked bytes | Reason |
| --- | --- | --- | ---: | --- |
| TypeScript | 5.9.3 | Apache-2.0 | 23,625,066 | Established compiler and strict typecheck. Direct development dependency with no transitives. |
| `@types/node` | 24.19.5 | MIT | 2,615,177 | Checks against the lower of the targeted Node majors. Direct development dependency. |
| `undici-types` | 7.24.6 | MIT | 116,546 | Transitive declarations selected by `@types/node`. |

The licenses allow use in this MIT project with the applicable upstream
notices. Nothing from these packages is copied into the source or shipped
with the built CLI. npm audit covers advisories known to its registry at
execution time. See the [recorded audit](TEST-MATRIX.md).

| Candidate | Assessment |
| --- | --- |
| Node standard library | `parseArgs`, `node:test`, strict UTF-8 decoding and `fs/promises` cover the required behavior on the target Node majors. Cross-platform execution remains an explicit test matrix item. |
| Commander 14.0.3 | MIT, no npm transitives, about 209 kB unpacked. Its subcommand ergonomics could help a larger command surface. Two commands and fixed argument rules use the Node parser. [npm](https://www.npmjs.com/package/commander/v/14.0.3) |
| Ajv 8.17.1 and Zod 4.3.6 | Both MIT. The assessed Ajv has four direct production dependencies and about 1.03 MB unpacked. Zod has zero production dependencies and about 4.34 MB unpacked. Their schema features would add a dependency and update surface while the current fixed schemas still require Guardian-specific rules for paths, file identity and exact inventory. [Ajv](https://www.npmjs.com/package/ajv/v/8.17.1) · [Zod](https://www.npmjs.com/package/zod/v/4.3.6) |
| Firebase Tools | Apache-2.0. Reuse the official public CLI as a separately installed tool after qualification. That keeps its much larger dependency tree and Java runtime outside the Guardian package. [G2-A evaluation](../g2-a/OPEN-SOURCE-EVALUATION.md) |
| restic | BSD-2-Clause. Its verification and recovery model informs the design. Guardian's import-ready directory and pinned Firestore envelope have different requirements from restic's storage format. [G1 alternatives](../research/COMPETITIVE-ANALYSIS.md) |

Package counts and sizes quantify development and distribution costs.
Performance benchmarks require working native exports and remain pending.
Maintain the zero-runtime-dependency contract until a measurable product
need justifies adding a package. Reassess maintenance, security, licenses
and platform behavior at that point.

## G2-C integration points

1. Use `loadConfig` as the schema boundary, then qualify the real project,
   Firebase configuration and private local storage layout. Validate
   canonical paths, overlap, ownership and permissions. Check the demo
   project, Firestore-only scope and loopback settings before spawning.
2. Add trusted Firebase CLI resolution rooted at the explicit project
   workspace and run the pinned regular entry point with Node and an
   argument array using `shell: false`. Isolate the process environment,
   preserve exit status, bound timeout and log capture, and record observed
   versions. A future publication attempt needs a confirmed successful
   export and explicit handling of cancellation and ambiguous outcomes.
3. Keep staging and publication behind the repository boundary. Once the
   upstream writer is quiescent, use `validateFirebaseExport` and an exact,
   stable and bounded tree walk that streams file lengths and SHA-256.
   Validate inventory before building a manifest and compare against a
   separately observed inventory when verifying. Publish only after all
   checks and filesystem durability rules pass.
4. Implement locks, crash recovery, stable reads and delayed cleanup under
   the [G1 architecture](../architecture/ARCHITECTURE.md). Use the existing
   error mappings for busy, cancelled and I/O states. Exercise deterministic
   interruptions during export separately from shutdown after a completed
   export. Restore, retaining prior generations and native cold readback have
   separate acceptance tests.

Portable file inspection assumes a private root with cooperating writers.
Race-free hostile-writer containment, same-device mount aliases, NTFS
reparse behavior, macOS/APFS, and Windows/Node 26 runs require further
qualification. The native Windows Unicode and process findings apply to the
recorded toolchain and procedure. A byte-perfect inventory establishes
integrity against its trusted baseline. A real cold import and independent
readback establish recovery for the tested dataset.
