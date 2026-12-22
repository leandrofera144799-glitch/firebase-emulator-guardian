# Firebase Emulator Guardian

Guardian stores and verifies completed Firestore Emulator exports locally for
explicit demo projects. It can prepare a verified copy in a new, disposable
directory. A successful preparation confirms the copy against its manifest
and confirms lease release. Native import, readback and durability are
separate results.

This is the publication candidate `0.1.0-preview.1`. Firebase Emulator Guardian is
independent of Google and Firebase and uses the MIT license.
[Preview notes](docs/g3-r3/RELEASE-READINESS.md) · [Compatibility](docs/g3-r3/COMPATIBILITY-MATRIX.md) · [Quickstart em português](docs/pt-BR/QUICKSTART.md)

## Install the reviewed tarball offline

Download `firebase-emulator-guardian-0.1.0-preview.1.tgz` alongside the
delivery's `SHA256SUMS.txt`. Compare SHA-256 before installation. From the
download directory on the measured Linux lane:

~~~sh
tarball="$(pwd)/firebase-emulator-guardian-0.1.0-preview.1.tgz"
grep '  firebase-emulator-guardian-0.1.0-preview.1.tgz$' SHA256SUMS.txt | sha256sum -c -
prefix="$(mktemp -d)"
npm install --prefix "$prefix" --offline --ignore-scripts --no-audit --no-fund "$tarball"
installed="$prefix/node_modules/firebase-emulator-guardian"
guardian="$prefix/node_modules/.bin/firebase-emulator-guardian"
"$guardian" --version
node "$installed/examples/synthetic/setup.mjs"
~~~

Expected version is `0.1.0-preview.1`. Use the printed workspace and the
installed shim for the synthetic workflow. The reviewed tarball has zero runtime dependencies. The first public release awaits separate owner authorization.

## Install and build from a reviewed checkout

The tested lane is Node.js 24.22.3 with npm 11.19.1 on Linux. Use the lockfile.
The synthetic example uses Node only. For real exports, use the separately
qualified native toolchain of Firebase CLI **16.0.1**, Firestore Emulator
**1.23.0** from the official distribution and **Java 25**. This toolchain has historical Windows evidence. The exact preview tarball
awaits Windows qualification. The operator creates a completed export and gives its path to Guardian. Guardian does
not start Firebase, Java or an emulator. The engine range is Node 24.x. Only the exact tested patch is qualified here.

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
explicitly. [Compatibility](docs/g3-r3/COMPATIBILITY-MATRIX.md)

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
[lease recovery procedure](docs/g3-r2/LEASE-RECOVERY-PROCEDURE.md).

## Version compatibility and downgrade

R2 and compatible successors read V1 manifests from stable releases and
numbered previews. R1 rejects a preview manifest with `MANIFEST_INVALID/3`.
On a mixed store R1 rejects the complete listing and returns no partial
list. R1 can still verify and restore a known stable ID, and it can append
a stable generation if the lease permits. A rejected preview restore
stays `not-prepared`. The preview generation is preserved, and the lease
follows the existing acquisition, rejection and release contracts.

Record stable snapshot IDs before upgrading. Use a compatible reader on a
mixed store, and use a separate store for routine R1 work after downgrading.
Keep manifests, generations and leases intact during inspection.
[Downgrade compatibility](docs/g3-r3/DOWNGRADE-COMPATIBILITY.md)

## Contribute

We welcome feedback on setup, diagnostic clarity and reproducible synthetic
workflows after the owner opens the preview. Share the exact runtime and
filesystem, stable diagnostic codes and a minimal synthetic example.
See [Contributing](CONTRIBUTING.md), [Code of conduct](CODE_OF_CONDUCT.md) and [Security](SECURITY.md).
