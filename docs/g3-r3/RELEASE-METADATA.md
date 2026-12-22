# npm metadata and controls

| Field | Candidate |
| --- | --- |
| name / version | `firebase-emulator-guardian` / `0.1.0-preview.1` |
| license | MIT |
| engines.node | `24.x`, distinct from qualified Node 24.22.3 |
| bin | `./dist/cli/bin.js` |
| publishConfig | access `public`, tag `preview` |
| runtime dependencies | zero |
| dev dependencies and lock | unchanged |
| previous private guard | `private: true` in authenticated G3-R2 tarball |
| publication candidate | private key absent, as authorized |

Distribution documentation uses a focused allowlist of reviewed files.
Build, tests, pack and offline install have no publication lifecycle
hook. Repository templates contain no publishing workflow. Validation
uses a disposable credential-free npm environment and disables lifecycle
scripts for package install. No real publication or registry write forms
part of validation. Always require the exact frozen digest, external
qualification, control checks and separate owner authorization for any
release. Keep `preview` distinct from `latest`.
