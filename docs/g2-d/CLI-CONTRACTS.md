# CLI contracts

## Grammar

```text
guardian
guardian {help|-h|--help|version|-v|--version}
guardian {backup|list|verify|restore|doctor} {-h|--help}
guardian backup --config=PATH --project=DEMO --source=PATH --java=VERSION --confirm-complete-quiescent [--dry-run] [--json]
guardian list --config=PATH [--limit=N] [--json]
guardian verify --config=PATH --snapshot=ID [--json]
guardian restore --config=PATH --snapshot=ID --destination=recovery/NAME --confirm-disposable [--dry-run] [--json]
guardian doctor --config=PATH [--json]
```

Here `guardian` means the package executable `firebase-emulator-guardian` or
`node dist/cli/bin.js` with the appropriate executable path. Options can be
reordered after the command. Values use `--key=value`, and flags have no
value. Short aliases are limited to help and version. The parser rejects extra
positionals, duplicate options, quotes embedded in values, option terminators
and unknown switches. Shell quoting can enclose an entire token containing
spaces in a path. At most eight tokens and 1,024 UTF-8 bytes per token are
accepted. There are no implicit configuration or mutation targets.
A snapshot ID uses the existing V1 UTC timestamp and 16 lowercase hex digits.

## Authorization and roots

Run in a canonical private workspace. `--config` is rooted there. The Guardian
V1 schema is unchanged. Its directory is a canonical private base. The
configured store must already exist. Backup and doctor check the configured
Firebase JSON as a bounded regular file containing an object. Guardian never
passes it to Firebase. Backup requires the exact configured demo project and
a canonical private source inside the same base. Source, store, config and
configured Firebase JSON must be disjoint. The `recovery/` namespace is
reserved for disposable copies under that base. Each path uses the G2-B
portable relative-name grammar. The operator excludes writers that do not
cooperate with Guardian and uses an authorized local filesystem.

`list` reports only the published namespace, in ascending ASCII ID order.
It checks each generation's immediate layout, the V1 manifest and matching
ID. It reports corruption with an error instead of quietly omitting entries.
The default limit is 1,000, configurable from 1 to 10,000. The limit applies
to the complete namespace. A larger namespace returns an explicit limit error.
Payloads are hashed only by verification and copy workflows. List and verify
serialize with writers using the store lease.

`restore` requires a new lowercase direct child of an existing private `recovery/`
directory and a manifest from the configured project. The explicit
disposability confirmation authorizes using that directory only for recovery
preparations. Keep it separate from active data and every upstream export
source, including sources used before G2-D. A prepared copy appears at the
selected destination's `export/` child. Use it only after a prepared result
and a confirmed lease release.

`doctor` observes PATH candidates and local paths, and reports store lock
and pending stage observations. Its PATH check uses up to 256 absolute entries.
It does not execute those candidates. Firebase or Java executable presence
establishes availability of a candidate. The running version remains
unavailable. Node and Guardian versions are observed from this invocation.

Dry runs report a plan and revalidation items, including a blocker when one
is known. Backup checks the envelope, binary and bounded source layout.
Restore checks destination vacancy and the published header and envelope
where the store is available. No dry run takes a lease, hashes the complete
payload, or establishes the eventual outcome. Run the actual command to
recheck live preconditions.

## Limits and errors

The [G2-B bounds](../g2-b/CONTRACTS.md) and [G2-C verifier diagnostics](../g2-c-r2/DIAGNOSTICS.md)
apply. There are no new Guardian error codes. A conflicting restore destination
uses `IO_FAILED` with a `destination` issue phase for a real attempt, or a
blocked dry-run result. Published content may fail with exit 2 when filesystem
identity, confinement or bounds fail. The existing specific exit 3 errors
cover missing or invalid content and inventory.

| Exit | Meaning |
| --- | --- |
| 0 | Command completed or dry-run checks passed |
| 2 | Invalid input, configuration, unsafe path or filesystem entry, or exceeded bounds |
| 3 | Missing or invalid snapshot, manifest, envelope, binary, or inventory mismatch |
| 4 | Occupied store or unconfirmed lease ownership or release |
| 5 | Unsupported pinned Firebase envelope version |
| 6 | Local I/O, output stream, incomplete durability, unresolved operation, or internal error |
| 130 | Cooperative cancellation observed before publication or preparation |

Text operations write an indented result to stdout and a diagnostic line to
stderr when applicable. Help and version keep their original plain-text
output and exit behavior.
