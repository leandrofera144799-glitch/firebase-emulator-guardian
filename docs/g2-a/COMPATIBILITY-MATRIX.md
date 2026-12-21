# Compatibility matrix

| Check | Environment | Status | Evidence |
| --- | --- | --- | --- |
| Required base | Current fetched main from the stated repository | PASS | PR #1 merge `2797832f76e4c63a6bdc43e1191803668d350888`. Second parent is `69b83a06594143262feb92a05c2a8c05e24a05ae`. The tree includes all 13 G1 documents. |
| CLI runtime | Linux x86_64, overlayfs, Node 24.22.3, Firebase CLI 16.0.1 | PASS | Isolated CLI reports 16.0.1 and executes `emulators:export`. |
| Java minimum | Linux, JDK 25.0.5.1 and comparison with Debian OpenJDK 21.0.13 | PASS | Firebase CLI reaches artifact acquisition with JDK 25 and rejects Java 21 before download. |
| Firestore emulator acquisition and initial startup | Linux, exact 1.23.0 distribution | BLOCKED | Official setup and start fail at download. Direct HTTPS proxy returns 403. |
| Native round trip and recovery probes | Linux, Node 24, Firebase CLI 16.0.1, JDK 25 | BLOCKED | Verified Firebase-specific JAR missing. |
| Linux ext4 qualification | Dedicated ext4 filesystem | NOT_RUN | Runtime workspace reports overlayfs. |
| Windows and NTFS | Actual Windows runner | NOT_RUN | No execution. |
| macOS and APFS | Actual macOS runner | NOT_RUN | No execution. |
| Node 26 and secondary 15.40.0/JDK 21 lane | Separate toolchain | NOT_RUN | No cross-toolchain result. |
| True cross-version import | Two qualified toolchains and independently generated exports | NOT_RUN | Requires both verified toolchains and a healthy baseline. |

The [registry metadata](https://registry.npmjs.org/firebase-tools/16.0.1) declares Node `>=22.0.0 || >=24.0.0`. The tagged Firebase CLI implements the [JDK minimum](https://github.com/firebase/firebase-tools/blob/v16.0.1/src/emulator/commandUtils.ts) and pins an exact [Firestore artifact](https://github.com/firebase/firebase-tools/blob/v16.0.1/src/emulator/downloadableEmulatorInfo.json). Installation and CLI behavior were tested. Emulator compatibility requires a real export and cold import.
