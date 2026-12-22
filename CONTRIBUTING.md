# Contributing

Use Node 24 and npm with the committed lockfile. Run `npm ci --ignore-scripts`,
`npm run typecheck`, `npm test`, `npm run test:preview` and
`npm run test:package`. Use a private disposable workspace and synthetic data.
The preview drills build on the official suite and are reported separately.
[Regression coverage](docs/g3-r1/REGRESSION-COVERAGE-MATRIX.md)

Open a focused issue or pull request against the authorized candidate.
Include the revision, platform, filesystem, runtime versions, exact
synthetic steps and expected versus observed results. Report PASS, FAIL,
BLOCKED and NOT_RUN separately. Explain changes to filesystem invariants,
output contracts and platform checks. Include test IDs and evidence of how
to reproduce them. Keep user-facing changes aligned in English and pt-BR.

After preview opening, feedback on first use, diagnostics and safe recovery
is especially welcome. Use synthetic bytes and sanitized outputs, and keep
private snapshots, tokens, credentials and absolute home paths out of issues.
[Security reporting](SECURITY.md)
