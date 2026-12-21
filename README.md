# firebase-emulator-guardian
Open-source toolkit for automated Firebase Emulator backups, safe recovery, integrity verification, and cross-platform data persistence.

The G2-B development build provides CLI help and version output, plus internal
contracts for configuration, Firestore export metadata and snapshot manifests.

## Development setup

Use Node.js 24 or 26 and npm. From a clean checkout, run:

```sh
npm ci --ignore-scripts
npm run build
npm run typecheck
npm test
node ./dist/cli/bin.js --help
node ./dist/cli/bin.js --version
```

The package declares `firebase-emulator-guardian` as its executable. This build
exposes help and version. The native Firebase adapter awaits qualification.

See the [G2-B contracts](docs/g2-b/CONTRACTS.md), [technical report](docs/g2-b/REPORT.md),
[test matrix](docs/g2-b/TEST-MATRIX.md) and [continuity checkpoint](docs/g2-b/CHECKPOINT.md).

Firebase Emulator Guardian is an independent MIT-licensed project unaffiliated
with Google or Firebase.
