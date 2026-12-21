# CLI design

Use `firebase-emulator-guardian` as the proposed executable and npm package name. The shorter `guardian` executable already exists in npm. See the [name search](../research/COMPETITIVE-ANALYSIS.md#search-coverage-and-naming). Examples describe the planned interface.

| Command | Contract | Delivery |
| --- | --- | --- |
| `init` | Write a starter config via exclusive create after validating options. Print the backup location, suggest an ignore rule, and leave `firebase.json` and `.firebaserc` alone. | Later convenience. A documented small JSON file is sufficient for MVP. |
| `backup` | Export to isolated staging and publish a uniquely named generation. A dry run checks the config, installed npm package version and store layout through read-only filesystem operations. Run doctor for executable checks. | MVP |
| `list` | Show snapshot ID, time, scope, producer CLI version and manifest readability. Listing never labels an unchecked snapshot as verified. | MVP |
| `verify <id>` | Verify the whole stored tree and report checksum, file-set or envelope errors. Works offline with the recognized manifest. | MVP |
| `restore <id> --into <existing-parent>` | Verify and materialize a new import directory with a generated name under the supplied parent. Print the new path and the next manual Firebase import command. A dry run verifies the source and checks the destination plan without copying. | MVP |
| `doctor` | Check Node, Java and firebase-tools presence and compatibility, safe project/config selection, known store layout and access. Report the presence of an unresolved lock without trying to break it. Never print secret values. | MVP |
| `prune --keep-last <n> [--apply]` | Default to showing the candidate plan. Require a positive count and explicit apply. Report pinned, corrupt and unrecognized entries separately. | Later, after deletion and recovery tests. |
| `watch --interval <duration>` | Foreground periodic backup. Require a positive bounded interval, skip missed ticks, avoid overlapping attempts and report age of the last successful checkpoint. Stop on an unresolved upstream transaction. | Later. The MVP works with external schedulers and CI by invoking `backup`. |

## Configuration

Use `guardian.json` in the project directory or explicitly select it with `--config <file>`. Resolve relative paths from the configuration file, regardless of invocation directory. No implicit project selection from `.firebaserc`, environment variables or cloud credentials. Reject unknown keys, conflicting paths, and non-demo IDs. No user-defined commands.

```json
{
  "schemaVersion": 1,
  "projectId": "demo-guardian",
  "firebaseConfig": "firebase.json",
  "backupRoot": "../emulator-backups/demo-guardian"
}
```

The backup scope is the default Firestore database. The config schema leaves out retention, scheduler and arbitrary executable paths until their contracts are qualified. The backup root is private and outside the checkout in this example. Create the private root before running the first backup. For explicit versions, install the qualified Firebase CLI into the project's npm toolchain and use the matching version when importing.

```sh
# In a local demo workspace, start the emulator in one terminal.
firebase emulators:start --only firestore --project demo-guardian --config firebase.json

# From another terminal, once fixture data exists and writes are quiesced.
firebase-emulator-guardian doctor
firebase-emulator-guardian backup --dry-run
firebase-emulator-guardian backup --json
firebase-emulator-guardian list
firebase-emulator-guardian verify 20261221T140500Z-27d5ea2a16b64f8a
firebase-emulator-guardian restore 20261221T140500Z-27d5ea2a16b64f8a --into ../recovery --dry-run
firebase-emulator-guardian restore 20261221T140500Z-27d5ea2a16b64f8a --into ../recovery
# After safely stopping the original suite, import the path returned by restore
# in an isolated demo workspace or session with the same qualified version.
firebase emulators:start --only firestore --project demo-guardian --config firebase.json --import="<restored-path>"
```

The ID is illustrative. `../recovery` must already exist as a private parent. Do not use the stored snapshot as the target of `--export-on-exit`. If an independent exit export is desired, point it at another disposable directory.

## Output and exit status

In automation, `--json` emits one versioned JSON result on stdout with a command name, status, stable code and relevant metadata. Human-readable diagnostics and optional sanitized progress go to stderr. A future watch stream should use one JSON object per line. Default logs omit payload content, credentials, upstream environment and raw upstream output. Only show the explicit local paths needed to operate the workflow.

| Exit | Category | Example message |
| --- | --- | --- |
| 0 | Success or successful plan | `SNAPSHOT_CREATED` Snapshot saved. |
| 2 | Invalid arguments/configuration or unsafe target | `UNSAFE_PROJECT` Choose an explicit demo project ID starting with demo-. |
| 3 | No snapshot or failed verification | `INVENTORY_MISMATCH` Export differs from the recorded inventory. Verify an earlier snapshot. |
| 4 | Busy, stale lock or interrupted outcome | `STORE_LOCKED` Store is locked. Retry after the operation finishes. If the owner is gone, follow the recovery procedure. |
| 5 | Missing or unsupported prerequisite | `FIREBASE_VERSION_UNSUPPORTED` Install the version listed by doctor. |
| 6 | Upstream export or local I/O failed | `EXPORT_FAILED` Export failed and no new snapshot was confirmed. Check that the demo emulator is running and run doctor. |
| 130 | Guardian handled Ctrl+C before commit | `CANCELLED` Operation canceled. Inspect staging if the export may still be running. |

A process killed by the OS may emit no status. A commit whose final sync failed reports its ID and uncertain durability with an I/O failure code. Dry-run success promises no future write or continued availability. Dry runs open sources read-only, create no locks, directories or manifests, start no processes and provide no reservation. `restore --dry-run` requires a stable read of the source and reports concurrent disappearance as busy or missing. Normal restore repeats checks under its lock.
