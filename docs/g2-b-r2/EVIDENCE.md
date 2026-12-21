# G2-B-R2 sanitized evidence

## Original candidate

The original source was still at `457cd7d94f4898dcccfe0ce137e86bf1a5067f33`.
Official `npm test` built the executable and returned 33 passed, 0 failed,
0 skipped. Separate synthetic reproductions recorded the following results
against the same build.

```text
FAIL F-01 config rounded schemaVersion to 1 and accepted it
FAIL F-01 manifest rounded schemaVersion to 1 and accepted it
FAIL F-01 manifest rounded bytes to 7 and accepted it
FAIL F-03 accepted unknown nonenumerable own property
FAIL F-02 exit=1 EPIPE=yes stack=yes checkout_path=yes stable_IO_FAILED=no
```

## Corrected candidate

```text
PASS F-01 config rejects the original token with CONFIG_INVALID, exit 2
PASS F-01 manifest rejects both original tokens with MANIFEST_INVALID, exit 3
PASS F-02 closed stdout exits 6 and emits one IO_FAILED on healthy stderr
PASS F-02 closed stderr and both pipes closed exit 6 when a write fails
PASS F-03 unknown hidden property rejected with MANIFEST_INVALID, exit 3
PASS npm test: 45 passed, 0 failed, 0 skipped
PASS historical verifier: 13/13, 11/11, 26/26
PASS exact scoped coverage: 26/26 in scope, 16 other paths outside scope
PASS npm audit and production-only audit: 0 advisories
PASS dist: 14 expected JavaScript files, 17 expected dry-run package entries
```

The version and integrity metadata of the retained packages matched the
lockfile. The locked versions remain `typescript` 5.9.3, `@types/node` 24.19.5 and
`undici-types` 7.24.6. The lockfile SHA-256 is
`5736375d9d1d2d8acc990203816d975ea06773b4d713da30dd032602afdb5311`.

The transfer report records the incremental bundle SHA-256, size, exact
prerequisite and import verification. The local manifest in this directory
covers the changed Git-file payload at the R2 commit, excluding itself.
