# Lease recovery drills

Run `npm run build` then `node --test regression/g3-r1/lease-recovery.mjs`.
Each case owns a separate synthetic workspace. Tests wait for the CLI child
and use a contemporary fixture-only identity record. The production command
does not create that record.

| ID | Fault after rename | Independent check | Expected operator disposition | Linux |
| --- | --- | --- | --- | --- |
| LR-transient | One metadata EIO | Proven identity; isolated verified copy | Authorized test-only quarantine; doctor, verify and list restore availability | PASS |
| LR-persistent | Metadata EIO continues into observer | Independent observation returns EIO | Keep lease and reservation | PASS |
| LR-missing | Move final directory aside in fixture | Authenticated parent has no final name | Hold; preserve displaced copy | PASS |
| LR-substituted | Replace with byte-identical directory | File identity changed | Hold even with identical bytes | PASS |
| LR-corrupt | Append to staged binary at final name | Independent verify detects mismatch | Hold; preserve source and copy | PASS |
| LR-ownership | Unknown regular entry in lock plus metadata EIO | Lock carries unexpected entry | Hold; preserve unknown object's bytes | PASS |

The suite checks retained-lease blocking, untouched original manifest and
payload, no replay or extra destination, and exact preservation of the
quarantined owner metadata. Existing official tests cover cancellation,
process interruption, failed release, and human/machine recovery output.
