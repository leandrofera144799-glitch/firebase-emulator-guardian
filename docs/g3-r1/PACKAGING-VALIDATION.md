# Packaging validation

Linux Node 24.22.3, npm 11.19.1. `npm ci --offline --ignore-scripts`
succeeded in the disposable checkout against the original lockfile.
`npm run test:package` compiles, packs locally, validates the content
and installs the generated tarball offline in a new prefix with lifecycle
scripts disabled. The version remains 0.1.0 with private=true.

| Check | Result |
| --- | --- |
| Metadata | MIT, Node 24.x or 26.x declared, correct executable entry, zero runtime dependencies |
| Archive | 34 files, 31,028 packed bytes and 117,706 unpacked bytes in the measured run |
| Included | Compiled CLI, license, English and Portuguese material, recovery and compatibility guidance, synthetic setup |
| Excluded | Private logs, test inputs from attachments, credentials, previous transfer artifacts, node_modules and caches |
| Installed behavior | Linux npm shim exercised for help/version, doctor, backup, list, verify, restore and an invalid text diagnostic. Byte check on the recovered fixture passed |
| Dependency audit | Registry returned zero advisories for the retained lockfile |
| Publication | Pending owner authorization; local pack and install only |

Repeat `npm run test:package` from the authenticated checkout. It reports
the exact file list and both archive sizes. The archive is a local checked
candidate for review.
