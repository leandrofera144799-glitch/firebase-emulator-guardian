# G2-B contracts

## Executable

`firebase-emulator-guardian` accepts `help`, `-h`, `--help`, `version`, `-v`
or `--version`. With no arguments it shows help. Each form accepts a single
token. Successful output goes to stdout with exit 0. Rejected input emits one
English diagnostic with a stable code on stderr, leaves stdout empty and
exits 2. The command name or argument contents are kept out of diagnostics.

An output write failure, including an asynchronously reported closed pipe,
sets exit 6. A stdout failure emits one sanitized `IO_FAILED` diagnostic
when stderr is writable. A stderr failure sets exit 6 without another
diagnostic attempt. Exit uses Node's normal stream lifecycle so healthy
output can drain. An unused output stream does not affect the command.

The commands and JSON result envelope in the [G1 CLI design](../architecture/CLI-DESIGN.md)
are the planned operational interface. The configuration, Firebase metadata
and manifest validators below are internal TypeScript APIs.

| Exit | Category | Current codes |
| --- | --- | --- |
| 0 | Success | Help or version |
| 2 | Invalid input or unsafe target | `INVALID_ARGUMENTS`, `CONFIG_MISSING`, `CONFIG_INVALID`, `UNSAFE_PATH`, `UNSAFE_FILESYSTEM_ENTRY`, `INPUT_LIMIT_EXCEEDED` |
| 3 | Missing or invalid snapshot data | `MANIFEST_INVALID`, `SNAPSHOT_MISSING`, `INVENTORY_MISMATCH`, `FIREBASE_METADATA_MISSING`, `FIREBASE_METADATA_INVALID`, `FIREBASE_BINARY_METADATA_MISSING`, `FIREBASE_BINARY_METADATA_INVALID` |
| 4 | Contention or unresolved operation | `STORE_LOCKED` |
| 5 | Prerequisite or version mismatch | `FIREBASE_VERSION_UNSUPPORTED` |
| 6 | Export, filesystem or internal failure | `EXPORT_FAILED`, `IO_FAILED`, `INTERNAL_ERROR` |
| 130 | Handled cancellation | `CANCELLED` |

`GuardianError` owns the English message and exit status for each code.
`SNAPSHOT_MISSING`, `STORE_LOCKED`, `EXPORT_FAILED` and `CANCELLED`
reserve the G1 mappings for later workflows.

## Configuration v1

`validateConfig(value)` validates the four fields below.
`loadConfig(workspaceRoot, configPath = 'guardian.json')` reads bounded JSON
under a caller-authorized canonical directory and returns the schema and the
selected file's directory. Future operations use that directory as the base
for both paths, independent of the process working directory.

```json
{
  "schemaVersion": 1,
  "projectId": "demo-guardian",
  "firebaseConfig": "project/firebase.json",
  "backupRoot": "backups/demo-guardian"
}
```

The project ID uses lowercase ASCII letters, digits and hyphens, starts with
`demo-`, ends with a letter or digit and has at most 30 characters. Paths
target sibling areas under the configuration directory. For a store outside
the checkout, choose a trusted common parent and put the Guardian
configuration there. The stricter G2-B path rule supersedes the parent
segments illustrated in the G1 CLI design for this implementation. A
configuration path must not overlap either target. The Firebase configuration
and backup root must not overlap, including under ASCII case folding. Root
ownership and actual layout of those two targets are G2-C integration gates.

The JSON token for `schemaVersion` must be exactly `1`.

## Firebase export envelope

`parseFirebaseMetadata(bytes)` accepts the exact observed Firestore-only
envelope for Firebase CLI 16.0.1 and Firestore Emulator 1.23.0.

```json
{
  "version": "16.0.1",
  "firestore": {
    "version": "1.23.0",
    "path": "firestore_export",
    "metadata_file": "firestore_export/firestore_export.overall_export_metadata"
  }
}
```

`validateFirebaseExport(exportRoot)` additionally checks for the top-level
`firebase-export-metadata.json` and the referenced nonempty regular file.
Missing JSON, malformed JSON or shape, unknown CLI or Firestore version,
missing binary metadata and zero-length binary metadata have explicit
diagnostics. An empty export directory is rejected as missing metadata. A
synthetic envelope with only the two required regular files can pass structure,
as can the two-file layout observed for an empty Firestore database. Actual
empty-database semantics require a verified inventory and a cold import with
document absence checks. A changed or truncated nonempty binary can be found
by SHA-256 or length comparison against a trusted prior inventory. The
validator treats the native binary contents as opaque.

The shape is based on the [pinned source analysis](../g2-a/METADATA-ANALYSIS.md)
and [Windows evidence](../g2-a/windows/EVIDENCE.md). Firebase CLI's format and
Guardian's manifest each have their own version boundary.

## Manifest and inventory v1

`parseManifest(bytes)` decodes bounded JSON, while `validateManifest(value)`
checks an already decoded object. The exact top-level keys are:

| Field | Contract |
| --- | --- |
| `schemaVersion` | Integer `1`, independent of the toolchain |
| `snapshotId` | `YYYYMMDDTHHMMSSZ-` followed by 16 lowercase hex digits, with a valid UTC date and time |
| `completedAt` | Canonical UTC `YYYY-MM-DDTHH:mm:ss.sssZ` |
| `projectId` | Same explicit demo project constraint as the configuration |
| `scope` | `firestore-default-native` |
| `producer` | `guardianVersion` (three numeric components), `nodeVersion` (24 or 26 with minor and patch), `javaVersion` (25 with optional version components and build), `firebaseCliVersion` and `firestoreEmulatorVersion` (the exact envelope versions above) |
| `files` | Complete inventory of regular files relative to the upstream `export/` directory |

Each inventory entry has exactly `path`, `bytes` (a nonnegative safe integer)
and `sha256` (64 lowercase hexadecimal digits). Paths are in ascending ASCII
order. Duplicate paths, case aliases in any path component and file/directory
conflicts are rejected. The inventory includes both nonempty metadata files.
Other entries belong under `firestore_export/`. The snapshot's
`manifest.json` sits beside `export/` outside this inventory.

In the Guardian manifest JSON, `schemaVersion` must use the token `1`.
`bytes` uses `0` or an unsigned decimal integer beginning with `1`–`9`.
Signs, fractional parts and exponents are rejected, even when they would
decode to a safe integer. Tokens may represent values up to
`9007199254740991` at the JSON boundary. The lower 1 TiB aggregate limit
still applies to the inventory. These token rules apply to Guardian
configuration and manifest fields. The pinned Firebase envelope keeps its
own schema.

In-memory schema validators accept ordinary objects whose prototype is
`Object.prototype` and whose exact required own keys are enumerable string
data properties. Unknown keys, hidden properties, symbol keys and accessors
are rejected. Inspection of property descriptors avoids invoking getters on
ordinary objects. Arbitrary proxies are outside this contract.

`validateInventory(value)` validates and copies ordered entries.
`requireMatchingInventory(expected, observed)` takes validated inventories
and rejects a missing, extra, renamed, resized or digest-mismatched file.
G2-C supplies the observed inventory using a stable filesystem walk and
streamed hashing. A match demonstrates consistency with the trusted recorded
digests. Origin and importability require independent evidence.

## Paths and bounds

References use forward slashes and ASCII letters, digits, spaces, underscores,
hyphens and dots. Empty segments, leading spaces or hyphens, trailing spaces
or dots and Windows device names are invalid. Absolute paths, traversal,
Windows drive or UNC syntax, control characters, stream syntax and Unicode
references are rejected. The ASCII rule is conservative given the [historical
Windows Unicode failure](../g2-a/windows/RESULTS.md).

| Input | Limit |
| --- | --- |
| CLI parser input | 8 tokens, 1,024 UTF-8 bytes per token, with the executable grammar accepting up to one token |
| Config and Firebase envelope | 16 KiB per UTF-8 JSON document |
| Guardian manifest | 4 MiB UTF-8 JSON |
| JSON | Strict UTF-8, no byte-order mark or duplicate object keys, depth at most 16 |
| References | 240 ASCII characters total, 120 per segment, up to 16 segments |
| Inventory | 10,000 regular files and 1 TiB of declared bytes in total |
| Versions | 64 characters for validated manifest and export version fields |

The filesystem boundary checks relative paths before joining them to the
authorized root. It checks the root and components with `lstat` and
`realpath`, rejects links, special files, unexpected link counts and
device-ID changes, and checks file identity and length around bounded reads.
The root must be private and its non-cooperating writers excluded. Portable
path-based checks do not provide race-free containment against hostile
concurrent replacement. Platform-specific reparse points, mount behavior and
permissions require dedicated testing.
