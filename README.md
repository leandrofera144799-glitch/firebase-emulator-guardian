# Firebase Emulator Guardian

Guardian stores and verifies completed Firestore Emulator exports locally for
explicit demo projects. It can prepare a verified copy in a new, disposable
directory. A successful preparation confirms the copy against its manifest
and confirms lease release. Native import, readback and durability are
separate results.

This is a private public-preview candidate. Firebase Emulator Guardian is
independent of Google and Firebase and uses the MIT license.
[Preview notes](docs/g3-r1/PREVIEW-NOTES.md) · [Compatibility](docs/g3-r1/COMPATIBILITY-MATRIX.md) · [Quickstart em português](docs/pt-BR/QUICKSTART.md)

## Install and build from a reviewed checkout

The tested lane is Node.js 24.22.3 with npm 11.19.1 on Linux. Use the lockfile.
The synthetic example uses Node only. For real exports, use the separately
qualified native toolchain of Firebase CLI **16.0.1**, Firestore Emulator
**1.23.0** from the official distribution and **Java 25**. The operator
creates a completed export and gives its path to Guardian. Guardian does
not start Firebase, Java or an emulator. Node 26 is declared in package
metadata and awaits qualification.

~~~sh
npm ci --ignore-scripts
npm run build
npm run typecheck
npm test
npm run test:preview
npm run test:package
~~~

## Try the complete offline workflow

From the checkout, use a POSIX shell and keep the sample in a disposable
private workspace. Its bytes exercise structural integrity, not the native
Firestore importer.

~~~sh
guardian="$(pwd)/dist/cli/bin.js"
demo="$(node examples/synthetic/setup.mjs)"
cd "$demo"
node "$guardian" doctor --config=guardian.json
node "$guardian" backup --config=guardian.json --project=demo-guardian \
  --source=exports/completed --java=25 --confirm-complete-quiescent --json
node "$guardian" list --config=guardian.json --json
~~~

Copy the observed snapshot ID from backup or list into the variable below.
Under Windows policy A, backup may return IO_FAILED/6 with a confirmed
published ID and incomplete durability. Inspect and verify that ID
explicitly. [Compatibility](docs/g3-r1/COMPATIBILITY-MATRIX.md)

~~~sh
snapshot='paste-the-snapshot-id'
node "$guardian" verify --config=guardian.json --snapshot="$snapshot"
node "$guardian" restore --config=guardian.json --snapshot="$snapshot" \
  --destination=recovery/trial --confirm-disposable --json
~~~

Use `recovery/trial/export` only after exit 0 with `prepared` and a released
lease. For a deliberate safe diagnostic example, pass `--snapshot=invalid`
to `verify`. In text, exit 2 includes `UNSAFE_PATH` on stderr. Add `--json`
for a JSON envelope with `exitCode: 2` and `diagnostic.code: "UNSAFE_PATH"`.

If recovery reports `inspection-required` or the response is lost, preserve
the original store and disposable reservation, and follow the
[lease recovery procedure](docs/g3-r1/LEASE-RECOVERY-PROCEDURE.md).

## Contribute

We welcome feedback on setup, diagnostic clarity and reproducible synthetic
workflows after the owner opens the preview. Share the exact runtime and
filesystem, stable diagnostic codes and a minimal synthetic example.
See [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md).
