# Reproducible regression coverage

Run `npm ci --ignore-scripts`, `npm run build`, then the commands below.
Each suite has a separate origin and report. `npm run test:preview` calls
the four recovered executable probes and six producer drills. It does not
claim an independent rerun.

| Risk or requirement | Trackable cases and source | Reproduce | G3-R1 Linux |
| --- | --- | --- | --- |
| Historical config, CLI exits and Firebase envelope | Official `test/cli.test.mjs`, `config-filesystem.test.mjs`, `firebase-metadata.test.mjs`, `r2-contracts.test.mjs`, `cli-output.test.mjs` | `npm test` | PASS |
| Exact manifest, inventory and publication integrity | Official `manifest-inventory.test.mjs`, `snapshot-store.test.mjs` and `snapshot-verification-diagnostics.test.mjs` | `npm test` | PASS |
| Parent/file identity, temporality, special entries | Official `published-directory-diagnostics.test.mjs`, `temporal-directory-validation.test.mjs`, `snapshot-store.test.mjs` | `npm test` | PASS |
| Concurrency, phases, interruption and CLI | Official `operational-cli.test.mjs`, `g2-d-r2-operational.test.mjs`, `g3-recovery.test.mjs` | `npm test` | PASS |
| Official diagnostics and lease after publish; independent content comparison | Recovered G2-E-R1 `cli-smoke.mjs` | `npm run test:preview` | PASS |
| Compound filesystem durability phases | Recovered `durability-fault-probe.mjs`, EPERM/EACCES/EIO before/after commit | `npm run test:preview`; POSIX | PASS 6 injected assertions within the probe |
| Platform filesystem observations | Recovered `filesystem-probe.mjs` and `esm-probe.mjs` | `npm run test:preview` | PASS local probes; physical power loss NOT_RUN |
| Manual recovery and retention | Producer LR cases in [lease matrix](LEASE-RECOVERY-TEST-MATRIX.md) | `npm run test:preview` | PASS 6/6 |
| First-use and package shell path | Producer `regression/g3-r1/pack-smoke.mjs` | `npm run test:package` | PASS |
| Future independent replacement for the original 56 | Account E review and new execution | [Audit handoff](INDEPENDENT-AUDIT-HANDOFF.md) | NOT_RUN |

Recovered scripts are a different evidence set from the historical 56.
Their behavior can overlap official cases while offering separately
invoked checks. The preloads introduce faults only in disposable child
processes. No test counts are used as a substitute for case coverage.
