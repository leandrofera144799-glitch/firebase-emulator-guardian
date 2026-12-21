# G2-B-R2 findings

The baseline was the owner-specified candidate `457cd7d94f4898dcccfe0ce137e86bf1a5067f33`.
The reproductions below use synthetic inputs based on the owner-provided
findings. The original independent audit archive and raw logs were
unavailable for this run. R2 addresses each finding and awaits independent R3
revalidation.

## F-01 · Numeric precision at the JSON boundary · Medium

**Before.** The original candidate accepted `schemaVersion: 1.0000000000000001`
in both configuration and manifest JSON, and `bytes: 7.0000000000000001` in a
nested inventory entry. The observable values were `1`, `1` and `7`.

**After.** The config loader rejects the original config input as
`CONFIG_INVALID` (exit category 2). The manifest parser rejects both original
manifest inputs as `MANIFEST_INVALID` (exit category 3). A native
`JSON.parse` reviver checks the original source tokens for Guardian integer
fields after the syntax, duplicate-key and depth checks. Token length and
decimal order enforce the exact safe-integer boundary before accepting the
decoded numeric value. Firebase's envelope uses the existing parser policy
without Guardian's integer checks.

The new tests cover numeric and escaped keys, canonical 0, 1 and 7,
fractions of both kinds, exponents, signed and malformed tokens, overflow,
underflow and numeric-looking strings. At `9007199254740991` the JSON boundary
accepts the token and the lower inventory limit rejects the inventory
as `INPUT_LIMIT_EXCEEDED`. The token `9007199254740992` is rejected at the JSON
boundary as `MANIFEST_INVALID`. See the [contract](../g2-b/CONTRACTS.md) and
[regressions](../../test/r2-contracts.test.mjs).

## F-02 · Asynchronous stdout failure · Medium

**Before.** A real POSIX pipe with no reader made `--help` exit 1. The Node
`EPIPE` stack contained a checkout path and lacked the stable IO diagnostic.

**After.** A failed stdout write exits 6 and emits one
`IO_FAILED: A local filesystem operation failed.` line when stderr works.
Failed stderr writes exit 6 with no recursive diagnostics. Both streams closed
terminate under the same exit policy. Help remains healthy when stderr
is unavailable but unused. Unknown arguments and synchronous errors retain
their healthy-stream exits of 2 and 6 respectively.

The executable installs stream-scoped error handlers before writing and
lets Node drain output on exit. The Linux process tests close the read end
of anonymous pipes before starting the child and impose a finite timeout.
They compare the entire captured diagnostic output, covering both stack and
path redaction. Platform-specific qualification requires independent runs.
See the [regressions](../../test/cli-output.test.mjs).

## F-03 · Incomplete own-property inspection · Low

**Before.** A valid in-memory manifest with an extra nonenumerable own
`annotation` property passed schema validation. Its enumerable equivalent
was already rejected.

**After.** Every own key participates in the exact-key check. Required
properties must have enumerable data descriptors. Hidden or symbol keys,
missing fields, accessors and objects whose prototype differs from
`Object.prototype` are rejected with the caller's schema error. Descriptor
inspection avoids invoking getters on ordinary objects. Proxies remain
outside the contract. Configuration, inventory, producer records and the
Firebase envelope continue to accept ordinary JSON objects.
See the [regressions](../../test/r2-contracts.test.mjs).

## Scope

The trusted-root filesystem assumptions, opaque native binaries, independent
inventory verification and real recovery gates remain as documented in the
[G2-B technical report](../g2-b/REPORT.md). Further native work depends on the
official JAR and the owner-authorized next stage. Distribution contents need
a presentation and compatibility review before any future release.
