# Tooling inventory

| Tool | Availability and use | Status |
| --- | --- | --- |
| Git 2.56.1 | Fetched the required public repository revision, inspected history and packaged the branch. | PASS |
| Node.js 24.22.3 and npm 11.19.1 | Existing tools. npm installed the exact Firebase CLI into scratch using the configured registry and package integrity checks. | PASS |
| Firebase CLI 16.0.1 | Confirmed version in a clean child environment and used official setup, start and export commands. | PASS |
| Oracle JDK 25.0.5.1 | Official Linux x64 distribution installed in user-owned scratch. Its downloaded archive matched Oracle's SHA-256. Reached Firebase's artifact download stage. | PASS |
| OpenJDK 21.0.13 | Installed system Java. Used as a negative control. | PASS |
| Firestore Emulator 1.23.0, Firebase distribution | Required startup dependency. Official CLI installer failed and the canonical artifact host returned a proxy policy denial. | BLOCKED |
| Python 3.12.14 | Standard-library harness for processes, loopback REST, hashes, JSON and POSIX child-resource accounting. No Python packages installed. | PASS |
| curl 8.14.1, jq 1.7, tar, sha256sum | Probed the canonical host, inspected official metadata, unpacked verified downloads and checked digests. | PASS |
| Docker 29.9.2 | Daemon responds. No cached emulator image was listed. Containers were not run for this spike. | NOT_RUN |
| strace and unshare | Available locally. No tracing or namespace isolation run. | NOT_RUN |

npm emitted upstream deprecation warnings and reported one transitive lifecycle script outside the configured allow rules. No additional scripts were approved for this spike. The pinned CLI worked for the exercised preflight. The fixture harness forwards only needed local settings. TLS and trust verification remained enabled during installation.

Official sources include the [Firebase package registry](https://registry.npmjs.org/firebase-tools/16.0.1), [Node release schedule](https://github.com/nodejs/Release/blob/main/schedule.json), and [Oracle JDK checksum](https://download.oracle.com/java/25/latest/jdk-25_linux-x64_bin.tar.gz.sha256).
