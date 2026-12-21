# Toolchain and provenance

| Component | Version / observation | Evidence |
|---|---|---|
| Windows portable Node | 24.22.3, libuv 1.52.1, win32 x64 | Current read-only version probe; archive and executable hashes |
| Global Node | 24.15.0, libuv 1.51.0 | Current read-only version probe; reported negative control |
| Global npm | 11.12.1 | Current read-only version probe |
| Firebase CLI | 16.0.1 | Local package metadata and lock; runtime version reported |
| Isolated JDK | Temurin 25.0.5.1+2, x64 | Current version probe, archive and executable hashes |
| Global Java | Temurin OpenJDK 21.0.13+9 | Current version probe |
| Firestore emulator | 1.23.0 | CLI distribution pin, local artifact and cache |

The installed CLI metadata pins the official Firebase distribution at `https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.23.0.jar`, length 139904327, SHA-256 `05fc86a1b77fd2c2cb145b54a23755a48fdd990699aff2916b8d560bff55867a`. Both local JAR copies match. This is verification against the locally installed CLI's pin, not a new network download. See [TOOL-HASHES.csv](TOOL-HASHES.csv) for calculated digests of retained archives, binaries, CLI entry point and lockfile. These are local observations; no independent vendor checksum for either Windows ZIP was available in the audited sources. Hashing a CLI entry point alone does not authenticate every installed package.

The package lock records Firebase CLI 16.0.1 with registry integrity `sha512-fL4hFXEtCuaLYyn3gMDu3U1Rer9NW30O0DZEoEvJIzynOOjDalSPM2E4zUzIxhcQjunduF0mrS41pWBu2Uz9Fw==`.

The retained npm audit JSON records **7 moderate**, 0 low/high/critical/info findings; 577 total dependencies. No automatic remediation, installation, upgrade, audit rerun or change to global tools was made. This is not a security clearance. The two restricted isolated-Java firewall adjustments are owner-reported; exact rule settings were not independently verified and were left unchanged.
