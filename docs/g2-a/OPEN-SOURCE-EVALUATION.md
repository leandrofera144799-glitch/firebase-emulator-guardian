# Open-source evaluation

| Candidate | Evaluation and use in G2-A | Decision |
| --- | --- | --- |
| Firebase Tools | Apache-2.0. Installed 16.0.1 and exercised its official commands. Version-pinned source defines the artifact integrity check and envelope expectations. | Reuse as an external tool. Keep its artifacts and payload files out of the Guardian package. [Source](https://github.com/firebase/firebase-tools/tree/v16.0.1) |
| Node standard library | Node 24 was used to run the official JS CLI. Node's standard modules provide subprocess, filesystem, SHA-256 and test APIs for the later TypeScript implementation. | Reuse built-ins and qualify their platform-specific behavior with real execution. [Child processes](https://nodejs.org/docs/latest-v24.x/api/child_process.html) · [Filesystem](https://nodejs.org/docs/latest-v24.x/api/fs.html) |
| Python standard library | Used for the disposable fixture harness and evidence. REST requests need no Firebase SDK or dependency installation. | Keep as contributor-only test tooling. The application has no Python runtime dependency. [Python library](https://docs.python.org/3/library/) |
| Eclipse Temurin JDK | OpenJDK distribution suitable for controlled CI toolchain provisioning. This run verified and used the Oracle JDK download available to the workspace. | Evaluate pinned Temurin in real CI. No JDK redistribution in the repository. [Temurin builds](https://github.com/adoptium/temurin25-binaries) |
| Google Cloud CLI Firestore component | The official Cloud SDK channel listed version 1.23.0. Its archive passed checksum verification but the JAR differed from Firebase CLI's exact expected artifact. | Reject as a replacement for this lane. [Official component index](https://dl.google.com/dl/cloudsdk/channels/rapid/components-2.json) |
| thoughtgears Docker wrapper | Apache-2.0. Its reviewed Dockerfile defaults to Firebase CLI 15.30.1 and installs JDK 21. | Useful setup reference. It cannot qualify the intended toolchain without a separate exact build and verified cache. [Dockerfile](https://github.com/thoughtgears/docker-firebase-emulator/blob/main/Dockerfile) |
| restic | BSD-2-Clause. Mature model for checking stored snapshots and independently restoring a generation. | Reference user-facing terminology and failure handling. No import of code or backup-format dependency. [Project](https://github.com/restic/restic) |

The spike adds no runtime package to Guardian. Review the terms and provenance of any later redistributed artifact separately from the license of its installer.
