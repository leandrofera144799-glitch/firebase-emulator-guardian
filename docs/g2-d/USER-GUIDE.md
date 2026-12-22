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

## Windows publication and native import

On Windows, Guardian flushes snapshot files and the manifest. When the
rename completes and the lease is released, it returns
`published-durability-incomplete`, `IO_FAILED` (exit 6), and the published
`snapshotId`. The Windows path lacks a confirmed directory flush, so
publication can be visible while durability is incomplete. On the tested
Linux lane, exit 0 for backup requires the pre- and post-rename directory
flushes and successful lease release. A successful flush reports the
filesystem operation's result. Actual power-loss survival requires
separate qualification.

After exit 6 with a published ID, keep the export and store intact. Read
the result's publication, durability and issues, then use `doctor` and,
once the store is quiescent and the lease is released, use `list` and
`verify --snapshot=<published-id>`. Verification establishes present
integrity against the manifest. If publication or lease release is
uncertain, preserve the artifacts for owner inspection before continuing.
Avoid rerunning backup as a recovery step.

For native Firestore cold import on the Windows versions tested by the
owner, use a disposable copy under an ASCII path, including the entire
path to its export. ASCII paths with spaces worked when passed as one
argument. The owner observed intact Unicode document data and a native
import failure when the filesystem path contained `Ω`. Guardian's
portable ASCII grammar for relative file references is a separate
constraint. Qualify native import and readback independently of Guardian
verification.
