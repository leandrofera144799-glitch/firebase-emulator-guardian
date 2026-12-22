# Public preview readiness

| Gate | Status | Evidence |
| --- | --- | --- |
| Canonical guide and PT-BR entry | PASS | Root README, aligned [quickstart](../pt-BR/QUICKSTART.md) and synthetic fresh workspace |
| Full offline first use | PASS Linux | Installed CLI shim, help/version, doctor, backup, list, verify, restore, text and JSON |
| Recovery guidance | PASS lab | [Runbook](LEASE-RECOVERY-PROCEDURE.md) and deterministic [operational drills](LEASE-RECOVERY-TEST-MATRIX.md) |
| Contributions and disclosure | Materials ready | CONTRIBUTING, SECURITY and GitHub issue/PR templates. Owner must approve and confirm private intake before launch |
| Same-version platform matrix | Pending | [Compatibility](COMPATIBILITY-MATRIX.md) records historical and candidate limits |
| Tag, npm release and public feedback | Owner authorization pending | [Version proposal](PREVIEW-NOTES.md). Local pack and install only |

The roadmap requires native platform coverage and maintainer readiness
for public preview. The G3-R1 candidate can be audited with a standard Node
checkout and an offline pack. Same-version native qualification is an open
release gate. [Original roadmap](../planning/ROADMAP.md)
