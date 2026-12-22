# Compatibility for 0.1.0-preview.1

The declared engine is Node 24.x. Observations apply only to the
toolchain and environment that produced them.

| Lane | Recorded state |
| --- | --- |
| Linux x86-64, overlayfs, Node 24.22.3, npm 11.19.1 | PASS, synthetic and offline package validation |
| Physical Windows for the frozen publication candidate | See external digest-bound matrix |
| G2-E-R1 Windows | Historical 179 PASS and 46 NOT_RUN. Two populated and one empty native recovery were historically verified |
| Full NTFS directory durability | Historical FAIL, EPERM. Alternative A returns IO_FAILED/6 with published ID and incomplete durability |
| Native Windows import on Unicode paths | Open limitation, separate from Unicode document content |
| Native Firestore on Linux | Historically BLOCKED, HTTP 403 for the official artifact |
| macOS, Node 26, network filesystems and real power loss | NOT_RUN |

The external qualification matrix binds future results to the artifact
digest. Native cold import and physical durability evidence are distinct
from prepared-copy integrity. [Windows handoff](WINDOWS-HANDOFF.md)
[Downgrade compatibility](DOWNGRADE-COMPATIBILITY.md)
