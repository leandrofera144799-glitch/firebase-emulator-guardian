# Compatibility matrix

| Lane | Status | Scope |
| --- | --- | --- |
| G3-R1 Linux x86-64, overlayfs, Node 24.22.3, npm 11.19.1 | PASS | Official suite, recovered and new synthetic probes, build, typecheck and clean local package install |
| Windows G2-E-R1 | Historical, 179 PASS / 46 NOT_RUN | Prior qualified two populated and one empty native recovery; G3-R1 Windows qualification is pending |
| Windows NTFS directory durability | FAIL historical | EPERM directory sync, strict alternative A. Known publication with incomplete durability returns IO_FAILED/6 with the snapshot ID |
| Windows native Unicode import | Open historical limitation | Use a dedicated follow-up drill; G3-R1 did not qualify Unicode import |
| Firestore Emulator 1.23.0 native Linux | BLOCKED | Official artifact HTTP 403 is historical and was not retried |
| G3-R1 Windows, macOS, Node 26, network filesystems, physical loss of power | NOT_RUN | Require separate environments and review |

Guardian's offline synthetic workflow needs Node and npm. Real demo exports
use Firebase CLI 16.0.1, official Firestore Emulator 1.23.0 and Java 25 in a
qualified environment. Node 24 and 26 are declared engines. Confirm native
imports and durability separately from preparation. [Windows handoff](WINDOWS-HANDOFF.md)
