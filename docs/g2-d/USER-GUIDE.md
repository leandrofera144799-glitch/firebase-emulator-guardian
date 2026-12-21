# Local user guide

Use Node.js 24 and npm for the tested Linux lane. In the source checkout, run
`npm ci --ignore-scripts` followed by `npm run build`. The following example
uses synthetic bytes and an explicit demo project. It runs without Firebase
or Java. Run it in a POSIX shell from the checkout.

```sh
guardian="$(pwd)/dist/cli/bin.js"
envelope="$(pwd)/test/fixtures/firebase-export-metadata.json"
workspace="$(mktemp -d)"
cd "$workspace"
umask 077
mkdir -p project store exports/completed/firestore_export recovery
printf '{}\n' > project/firebase.json
cat > guardian.json <<'JSON'
{
  "schemaVersion": 1,
  "projectId": "demo-guardian",
  "firebaseConfig": "project/firebase.json",
  "backupRoot": "store"
}
JSON
cp "$envelope" exports/completed/firebase-export-metadata.json
printf 'synthetic binary fixture\n' \
  > exports/completed/firestore_export/firestore_export.overall_export_metadata
```

Run the read-only diagnosis, dry run and actual backup after checking that
the source producer has finished and no writer can modify the export.
`--java=25` is an illustrative declaration for this synthetic fixture.
For an actual export, supply the producer's recorded Java version.

```sh
node "$guardian" doctor --config=guardian.json
node "$guardian" backup --config=guardian.json --project=demo-guardian \
  --source=exports/completed --java=25 --confirm-complete-quiescent --dry-run
node "$guardian" backup --config=guardian.json --project=demo-guardian \
  --source=exports/completed --java=25 --confirm-complete-quiescent --json
node "$guardian" list --config=guardian.json --json
```

Set `snapshot` to the published ID from the backup or list result.
A list result records structure only. Verification streams every file and
checks the exact file set, lengths and SHA-256 against the manifest.

```sh
node "$guardian" verify --config=guardian.json --snapshot="$snapshot" --json
node "$guardian" restore --config=guardian.json --snapshot="$snapshot" \
  --destination=recovery/trial --confirm-disposable --dry-run
node "$guardian" restore --config=guardian.json --snapshot="$snapshot" \
  --destination=recovery/trial --confirm-disposable --json
```

Use `recovery/trial/export` as the prepared disposable copy only after a
successful result. Keep published snapshots and upstream exports intact.
Native import and readback require a separate qualification drill. Use a new
destination name for each preparation.

If Guardian reports a lock or inspection state, stop writes and confirm all
clients and upstream producers are quiescent. Preserve the original export,
published generations, pending stage or preparation, and the lock. Record the
safe result status, exit code, and any reported snapshot ID for
the store owner. An occupied lock may be a live writer. An unconfirmed lock,
uncertain publication or incomplete durability requires owner-led inspection.
Treat a reported published ID as a possible existing generation before
considering any new backup. Guardian never clears ambiguous locks or retries
publication automatically. See the result meanings and troubleshooting gates.
[JSON output](JSON-OUTPUT.md) · [Failure model](FAILURE-MODEL.md)
