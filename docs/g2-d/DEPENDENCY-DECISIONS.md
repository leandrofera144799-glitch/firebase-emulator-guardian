# Dependencies and build

The private package retains TypeScript 5.9.3, @types/node 24.19.5, and
transitive undici-types 7.24.6 as development dependencies. Production modules
use Node built-ins. Package metadata and the lockfile are unchanged.

The canonical SHA-256 for `package-lock.json` is
`5736375d9d1d2d8acc990203816d975ea06773b4d713da30dd032602afdb5311`.
The npm lockfile integrity fields are enforced by `npm ci`. The evidence
execution uses a dedicated owner-private temporary npm cache and
`--ignore-scripts`, followed by explicit build, typecheck, test and pack
dry-run commands. The npm audit JSON is included in the evidence. Advisory
coverage is limited to the configured npm registry and the resolved graph.

Node 24.22.3 is the qualified candidate test runtime. Node 26 remains a
declared engine and an unexecuted validation gate. The npm pack dry-run
checks the development archive inventory without publishing a package.
[Tooling evaluation](OPEN-SOURCE-EVALUATION.md)
