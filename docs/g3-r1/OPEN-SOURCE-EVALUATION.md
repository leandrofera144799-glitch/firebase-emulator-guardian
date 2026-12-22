# Open-source evaluation

| Candidate | Fit, maintenance and cost | Decision |
| --- | --- | --- |
| Node test runner, subprocesses and fs/promises | Existing runtime primitives reduce dependencies and support deterministic fixtures with known ownership. POSIX and Windows assumptions remain explicit. [Node docs](https://nodejs.org/docs/latest-v24.x/api/test.html) | Reuse for producer and recovered cases |
| fast-check | Active MIT project with a direct pure-rand dependency. Shrinking helps generated data cases, while release blockers here are six known observation and operator states. [GitHub](https://github.com/dubzzz/fast-check) | Defer until useful adversarial generation has a defined invariant |
| fs-extra | Active MIT generic fs utilities with three direct runtime dependencies in the previously evaluated release. No lease state or identity contract. [GitHub](https://github.com/jprichardson/node-fs-extra) | Preserve existing fs policy; fixture copies use Node only |
| npm pack, npm ci and npm audit | Official commands expose the real tarball, lockfile, installed shim and advisory checks. The pack test uses a clean prefix and offline install of the produced tarball. [npm pack](https://docs.npmjs.com/cli/commands/npm-pack) | Adopt as runnable packaging and dependency gates |
| checkout + setup-node on GitHub Actions | Active MIT repositories, cross-platform runners and pinned action revisions are viable. Hosted runs do not provide NTFS/power-loss/native artifact evidence by themselves. [checkout](https://github.com/actions/checkout) · [setup-node](https://github.com/actions/setup-node) | Keep local reproducible scripts; owner can authorize pinned CI after review |
| Sigstore Cosign | Active Apache-2.0 project for release attestations. Requires a producer identity and a planned verification policy, plus tool distribution and lifecycle. [GitHub](https://github.com/sigstore/cosign) | Preserve Git, SHA-256 and verified transfer now; review release provenance separately |
| GitHub Markdown templates | Repository-native structure and no runtime dependencies. Supports issue triage and safe reproduction with contributor-visible text. [Documentation](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests) | Adopt issue and PR materials |

No runtime dependency, compiler or declaration version was added or changed.
No throughput comparison against uninstalled alternatives is claimed.
