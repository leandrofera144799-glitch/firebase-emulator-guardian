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

## Code and triage

- `src/cli/` handles arguments, command dispatch and responses.
- `src/store/` controls observed state, publication, copying and recovery.
- `src/domain/` and `src/config/` validate manifests, versions and settings.
- `test/` contains the official suite. `regression/` separates producer
  exercises and independently authored evidence. `examples/synthetic/`
  provides the offline fixture generator.

A triage example is a failed `verify` with an invalid snapshot ID. Run the
synthetic setup, issue `verify --config=guardian.json --snapshot=invalid`
and record `UNSAFE_PATH/2`. For a suspected recovery issue, use a new
synthetic workspace, record phase and exit status, and preserve the
source and destination. A maintainer then reproduces on the exact
revision and filesystem, records scope and outcome, and links a case
or documents why it could not be reproduced.

After opening, route reproducible failures to Bug report, platform runs to
Compatibility and proposals to Ideas. Triage security privately. Discuss
support scope in the issue and promote a platform only after the exact
tarball and relevant tests pass. [Code of conduct](CODE_OF_CONDUCT.md)
