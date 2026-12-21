# Compatibility matrix

| Check | Environment | Status | Evidence |
| --- | --- | --- | --- |
| Required base | Current fetched main from the stated repository | PASS | PR #1 merge `2797832f76e4c63a6bdc43e1191803668d350888`. Second parent is `69b83a06594143262feb92a05c2a8c05e24a05ae`. The tree includes all 13 G1 documents. |
| CLI runtime | Linux x86_64, overlayfs, Node 24.22.3, Firebase CLI 16.0.1 | PASS | Isolated CLI reports 16.0.1 and executes `emulators:export`. |
| Java minimum | Linux, JDK 25.0.5.1 and comparison with Debian OpenJDK 21.0.13 | PASS | Firebase CLI reaches artifact acquisition with JDK 25 and rejects Java 21 before download. |
| Firestore emulator acquisition and initial startup | Linux, exact 1.23.0 distribution | BLOCKED | Official setup and start fail at download. Direct HTTPS proxy returns 403. |
| Native round trip and recovery probes | Linux, Node 24, Firebase CLI 16.0.1, JDK 25 | BLOCKED | Verified Firebase-specific JAR missing. |
| Linux ext4 qualification | Dedicated ext4 filesystem | NOT_RUN | Runtime workspace reports overlayfs. |
| Windows same-toolchain Firestore | Windows x64, portable Node 24.22.3 / libuv 1.52.1, CLI 16.0.1, Temurin 25.0.5.1+2, Firestore 1.23.0 | PASS (limited, owner-reported runtime outcomes; artifact-backed subset) | Empty and three populated exports; generation-1 and empty cold restore reported; 12/12 historical populated manifest entries match. See [Windows report](windows/REPORT.md). Not a blanket Windows qualification. |
| Windows global Node export exit | Node 24.15.0 / libuv 1.51.0 | FAIL | Reported assertion after success message, exit -1073740791; root cause not established. |
| Windows Unicode import | U+03A9 path | FAIL | Retained Firestore failure log; ASCII workaround reported. |
| Windows adverse import rejection | Six fixtures | FAIL | 3 PASS / 3 FAIL; missing metadata silently skipped and unsupported version accepted. See [Windows result matrix](windows/RESULTS.md). |
| Windows post-completion interruption recovery | Portable lane | PASS (reported; copy integrity checked) | Interruption after completed export only; mid-export NOT_RUN. |
| Windows pipeline/redirection lifecycle | Observed 01/02 | FAIL (reported) | Java orphans; direct control reportedly clean; causal relationship unproven. |
| NTFS-specific qualification | Dedicated confirmed filesystem | NOT_RUN | Windows runner used; filesystem type not independently verified in consolidation. |
| macOS and APFS | Actual macOS runner | NOT_RUN | No execution. |
| Node 26 and secondary 15.40.0/JDK 21 lane | Separate toolchain | NOT_RUN | No cross-toolchain result. |
| True cross-version import | Two qualified toolchains and independently generated exports | NOT_RUN | Requires both verified toolchains and a healthy baseline. |

The [registry metadata](https://registry.npmjs.org/firebase-tools/16.0.1) declares Node `>=22.0.0 || >=24.0.0`. The tagged Firebase CLI implements the [JDK minimum](https://github.com/firebase/firebase-tools/blob/v16.0.1/src/emulator/commandUtils.ts) and pins an exact [Firestore artifact](https://github.com/firebase/firebase-tools/blob/v16.0.1/src/emulator/downloadableEmulatorInfo.json). Installation and CLI behavior were tested. Emulator compatibility requires a real export and cold import.
