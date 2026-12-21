# JSON output V1

With an exact `--json` on a recognized operational command, stdout contains
one newline-terminated JSON object. This also applies to rejected operational
arguments with the exact flag. Help, version and unknown command names use
their historical output. Standard error is empty for healthy JSON streams.
A stdout failure attempts one sanitized stderr diagnostic and exits 6.
A stderr failure exits 6 without attempting another diagnostic.
A closed pipe can prevent delivery after the operation took effect.

| Field | Shape |
| --- | --- |
| `schemaVersion` | Integer `1` |
| `command` | `backup`, `list`, `verify`, `restore`, `doctor` |
| `exitCode` | Result exit code, before any output transport failure |
| `result` | Optional command result object |
| `diagnostic` | Optional `{code, exitCode, message}` with structured lock fields where applicable |

```json
{"schemaVersion":1,"command":"verify","exitCode":4,"diagnostic":{"code":"STORE_LOCKED","exitCode":4,"message":"The snapshot store is locked.","state":"unconfirmed","verification":{"code":"SNAPSHOT_MISSING","exitCode":3}}}
```

A top-level lock diagnostic can carry `state` equal to `occupied` or
`unconfirmed`. When verification and release both fail, `verification`
retains exactly the primary code and exit code. The same shape describes
a failed structural check in list followed by an unconfirmed release.
Error codes and exit values are defined in the [CLI contracts](CLI-CONTRACTS.md).

| Command | Result fields |
| --- | --- |
| `backup` | `status` from G2-C, `publication`, `durability`, optional `snapshotId`, ordered `issues` when present, and source `provenance` after preflight. A preflight failure has one issue with phase `preflight`. |
| `list` | `status: "listed"`, selected `limit` and ordered `snapshots`. Each entry has `snapshotId`, `completedAt`, `projectId`, `structure`, `integrity` and `nativeRecovery`. |
| `verify` | `status: "verified"`, `snapshotId`, file count `files`, `integrity: "verified-against-manifest"`, and `nativeRecovery: "not-qualified"`. A failed check has a diagnostic. |
| `restore` | `status` (`prepared`, `not-prepared`, `inspection-required`), `preparation` (`prepared`, `not-prepared`, `unknown`), `lock`, ordered `issues`, selected `snapshotId`, `integrity`, and `nativeRecovery`. `lock` is `released`, `not-acquired`, `occupied`, `unconfirmed`, or `retained`. |
| `doctor` | `status: "diagnosed"`, `configuration`, `toolchain`, `platform`, `filesystemPolicy`, `exportProvenance`, `nativeRecovery`, and `linuxFirestoreQualification`. When configuration loads, includes `firebaseConfig` and `store`. The latter holds a diagnostic code or `{lock, pendingStages, publishedNamespace}`. |

For a dry run, `result` contains `status: "dry-run"`, `preconditions`
(`observed` or `blocked`), ordered `actions` and `revalidate` lists,
and provenance for a successfully inspected backup source. A known blocker
also has a diagnostic. Dry-run and doctor observations describe a moment in
time.

Publication issues use G2-C `{step, code, detail?, causeCode?}`.
Restore issues use `{step, code, exitCode}`. Backup provenance distinguishes
observed Guardian and Node versions, operator-declared Java, and values
verified in the Firebase export envelope. The latter are file observations.
Independent runtime observations for the source Firebase and Firestore
producers are unavailable to Guardian. Export completion and quiescence are
operator declarations.
