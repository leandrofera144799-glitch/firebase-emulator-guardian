# Failure model

Backup passes G2-C outcomes through to the CLI. No outcome triggers an
automatic retry.

| Outcome | Meaning | Operator response |
| --- | --- | --- |
| `not-published` | The operation has no confirmed publish. A normal precommit error reports its code. | Resolve the blocker before a new explicitly authorized attempt. |
| `published` | Rename, required sync and lease release completed. | Use the returned snapshot ID for verification. |
| `published-durability-incomplete` | Rename completed and the lease was released. A sync requirement failed or is unavailable. | Preserve the confirmed ID and inspect the store. |
| `inspection-required` | A transition or cleanup could not be confirmed, or the lease is unresolved. | Read `publication`, `durability`, IDs and ordered issues together. Preserve the relevant names and the lock. |

SIGINT and SIGTERM request cooperative cancellation with the same exit 130
when work stops before publication or preparation. A rename in flight can
complete. Confirmed publication keeps its ID. Postcommit sync and release
run through completion. Publication uncertainty retains the lease and
artifacts. The executable exits through Node's normal async output lifecycle.
SIGKILL and process failure before handler setup follow OS behavior.

A restore failure before the final rename attempts cleanup of only its
journal-owned entries while the lease is valid. A reported final-rename
failure is reconciled by inspecting both names. Unknown state retains the
reservation and lease. A known prepared copy with unconfirmed release is
reported as `inspection-required` with `preparation: "prepared"`.
When cleanup cannot remove an unexpected or replaced entry, it preserves it
and reports inspection. A failed cleanup can coexist with a confirmed
release. Treat all inspection outcomes as a pause pending owner review.

Store lock occupancy and unresolved ownership use exit 4. The public
verifier preserves its primary diagnostic when lease release succeeds. When
both steps fail, `STORE_LOCKED/4` and `unconfirmed` accompany the primary
`verification` code and exit code. List uses the same compound shape for
its structural checks. Doctor and dry runs observe the lock without taking
ownership.

If JSON delivery fails, exit 6 describes the output transport. The underlying
operation may already have succeeded. Inspect the store before retrying.
An unresolved lock has no automatic expiry. Coordinate quiescence among all
writers, preserve artifacts and use an owner-approved inspection procedure.
