# firebase-emulator-guardian
Open-source project for Firebase Emulator snapshot storage and recovery.

The G2-C development build adds internal storage for explicitly supplied,
completed Firestore exports. It locks the store, stages and verifies the
export, and publishes a new generation by rename. The CLI exposes help and
version. See the [G2-C technical report](docs/g2-c/REPORT.md).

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
