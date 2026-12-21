# Firebase Emulator Guardian

Firebase Emulator Guardian stores and verifies completed Firestore Emulator
exports locally. The G2-D development build provides `backup`, `list`,
`verify`, `restore` preparation and `doctor` for explicit demo projects.
A prepared copy has been checked against its manifest. Native cold import
and readback are separate qualification gates.

## Development setup

Use Node.js 24 and npm for the tested lane. From the checkout:

```sh
npm ci --ignore-scripts
npm run build
npm run typecheck
npm test
node dist/cli/bin.js --help
node dist/cli/bin.js --version
```

## Manual workflow

Set the CLI path while in the checkout and switch to a private workspace.
Use the synthetic setup in the user guide to reproduce this example without
running any Firebase services. [English user guide](docs/g2-d/USER-GUIDE.md) · [Guia em português](docs/g2-d/USER-GUIDE-PT-BR.md)

```sh
guardian="$(pwd)/dist/cli/bin.js"
cd /path/to/private-workspace
node "$guardian" doctor --config=guardian.json
node "$guardian" backup --config=guardian.json --project=demo-guardian \
  --source=exports/completed --java=25 --confirm-complete-quiescent --dry-run
node "$guardian" backup --config=guardian.json --project=demo-guardian \
  --source=exports/completed --java=25 --confirm-complete-quiescent --json
node "$guardian" list --config=guardian.json --json
```

Set `snapshot` to a published ID from the previous command.

```sh
node "$guardian" verify --config=guardian.json --snapshot="$snapshot"
node "$guardian" restore --config=guardian.json --snapshot="$snapshot" \
  --destination=recovery/trial --confirm-disposable
```

Find the prepared export at `recovery/trial/export` after a successful
restore. The package is private. Native Firestore Emulator 1.23.0 on Linux
remains blocked by the historical artifact download failure. [CLI contracts](docs/g2-d/CLI-CONTRACTS.md) · [JSON output](docs/g2-d/JSON-OUTPUT.md) · [Technical report](docs/g2-d/REPORT.md)

Firebase Emulator Guardian is an independent MIT-licensed project unaffiliated
with Google or Firebase.
