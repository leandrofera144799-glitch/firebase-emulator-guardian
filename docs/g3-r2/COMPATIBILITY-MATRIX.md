# Compatibility for 0.1.0-preview.1

| Lane | Status | Evidence and boundary |
| --- | --- | --- |
| Linux x86-64, overlayfs, Node 24.22.3, npm 11.19.1 | PASS, synthetic | Build, typecheck, 233 official tests, fixture exercises, independent audit cases, exact tarball offline install and CLI workflow |
| Windows on this exact tarball | NOT_RUN | Local NTFS and native readback handoff pending |
| Windows G2-E-R1 | Historical | 179 PASS, 46 NOT_RUN, prior two populated and one empty cold import with readback; ASCII spaces and Unicode content are historical |
| Integral NTFS directory durability | FAIL historical | EPERM on directory sync. Alternative A keeps published ID, incomplete durability and IO_FAILED/6 |
| Native Windows import path with Unicode | Open historic limitation, NOT_RUN on R2 | Diagnose on a separate verified copy after ASCII path control |
| Native Firestore Linux | BLOCKED historical | Official JAR acquisition reached HTTP 403; no new attempt |
| macOS, Node 26, network fs, real power loss | NOT_RUN | Separate qualification necessary |

The engine range declares Node 24.x compatibility for installation.
Qualification is based on observed results for the exact patch and
filesystem above. Native configuration references Firebase CLI 16.0.1,
Java 25 and official Firestore Emulator 1.23.0. The synthetic workflow
runs offline with Node/npm and makes no native claim.
[Windows qualification](WINDOWS-HANDOFF.md)
