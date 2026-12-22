# Inspect a retained recovery lease

Use this procedure for a private managed workspace with cooperating
clients. Recovery preparation can report `inspection-required`,
`preparation: unknown`, `lock: retained` and `IO_FAILED/6`. The error
can mean the final name could not be checked. A failed stdout write can
also exit 6 after an operation completed. Exit 4 can indicate a live
lease, uncertain ownership, or unconfirmed release. Preserve both roots.
[Recovery behavior](https://github.com/leandrofera144799-glitch/firebase-emulator-guardian/blob/748acbeffe2a4069a9b1b4fb6023386578b2400b/docs/g2-d/FAILURE-MODEL.md)

## 1. Identify and stop work

Record the authorized workspace, configuration, invoked command, snapshot
ID, destination basename, phase, exit code and observed result or loss of
output. Keep details in a private operator record. Identify the store's
`.lock` and the selected immediate child of `recovery/`. Candidate copies
may be at `.preparing` or `export` under the reservation.

Coordinate with the owner of every relevant Guardian client, producer
and importer. Confirm they have stopped and cannot start a new operation
during inspection. Check supervisors, scheduled jobs, open sessions and
shared users. PID absence and age alone establish neither quiescence nor
ownership. If any writer or host cannot be accounted for, stop here.
Use `doctor --config=guardian.json --json` to record observations.
`verify` and `list` may return STORE_LOCKED/4 while the lease is present.

## 2. Record independent identity and content

- Observe the canonical root, ancestor chain, reservation and `export`
  using non-following metadata checks. Record device, file ID and available
  creation time. Use reliable platform identities. Reject links, junctions,
  hardlinks, special entries, aliases or unexpected siblings. Record the
  lock and its direct entries privately. A valid lock contains a single
  regular owner file. Keep the owner token confidential.
- Inspect the exact raw contents of `.lock/owner` without following links.
  The only accepted form is 33 bytes: 32 lowercase ASCII hexadecimal
  characters (`0–9`, `a–f`) followed by a single LF byte (`0x0a`). Reject CRLF,
  uppercase, a BOM, extra bytes or a missing terminator. A valid form
  proves syntax only. Compare the untrimmed bytes or their digest with the
  trusted contemporaneous record of this operation. Also compare the
  owner file identity, link count and device. Cases I26 and I27 stop on
  content mismatch and invalid syntax respectively, even if the lease
  directory identity still matches. Never log or share the token.
- Require the contemporaneous record to bind the owner file, lease,
  reservation, expected destination and their canonical ancestor
  identities to the same observed operation. Reobservation after a
  failure cannot create missing historical evidence. If the record is
  absent, unreadable or inconsistent, preserve the objects and stop.
- Compare observations to reliable operation-time evidence such as
  recorded identities from an authorized filesystem audit. A name or a
  matching digest alone cannot establish identity. In an ordinary failed
  invocation no contemporaneous identity may be available. Treat that
  case as ambiguous and stop before manual intervention.
- Verify contents only after quiescence and a safe path walk. Preserve the
  original snapshot and copy an independently trusted manifest and the
  suspect export into a separate private disposable inspection workspace
  at `store/snapshots/<id>/manifest.json` and `store/snapshots/<id>/export/`.
  Give it its own `guardian.json` with the same demo project and backupRoot
  `store`. Avoid tools that follow links, ignore unrecognized files or
  overwrite existing entries. Confirm the two input trees are stable before
  and after copying. Run `verify --config=guardian.json --snapshot=<id>
  --json` from that scratch workspace. Record exact inventory, size and
  SHA-256 equality or the error. Use a second scratch store to independently
  verify the original generation if needed. Never fabricate a trust baseline
  from the candidate copy.
- Classify the observation as below. A new successful observation proves
  the reviewed state at its own time. Never reinterpret the failed
  invocation as having returned success.

| State | Criterion | Action |
| --- | --- | --- |
| Intact | Identity chain is proven, copy passes independent verify, trusted original intact | Consider the manual gate below |
| Absent | Reliable authenticated parent observation shows no final child | Preserve staging, reservation and lock for review |
| Substituted | Final or parent identity differs from the operation-time record | Preserve all names and objects for review |
| Corrupt | Known identity but independent verify rejects bytes, metadata or inventory | Preserve the copy and source, hold intervention |
| Ambiguous | I/O persists, lock ownership is not proven, unexpected entries appear, evidence is insufficient or quiescence cannot be guaranteed | Stop and escalate to owner, with the store paused |

## 3. Manual owner gate and availability check

Only use this gate for an intact case with proven ownership, canonical
same-device paths and recorded quiescence. Have the owner approve the exact
lease identity and an unused quarantine name in a fresh private holding
directory outside the store and recovery roots, on the same filesystem.
Record the authorization and recheck identities, contents and vacancy
immediately before any action, including the owner bytes and identity. The operator may perform a single manual
same-filesystem rename of the authorized `.lock` directory into that
holding directory. Keep all owner bytes and records there. A collision,
identity change, unexpected object, unavailable canonical lookup, or
uncertain rename is a stop condition. Do not copy-and-delete across devices,
delete any lease, overwrite a path or move the recovery reservation. Keep
third-party objects exactly where found. There is no Guardian command for
this step.

While writers remain quiescent, check the quarantined identity and the
absence of `.lock` with `doctor`. From the original workspace run `verify`
for the affected generation and then `list`. Preserve the exit statuses,
the copy and its source. If any check fails, keep the workspace paused and
bring the owner the observations. A later authorized recovery is a new
operator decision. Never replay the original command automatically. A real
demo cold import also needs separate platform qualification.
