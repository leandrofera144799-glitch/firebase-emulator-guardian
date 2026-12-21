# Security review

| Boundary | Control and residual risk |
| --- | --- |
| Root selection | Supply two private canonical directories and trusted parents. POSIX checks the caller UID and absence of group or other permission bits at both roots. Windows requires private ACLs provided by the caller. Windows ACLs and reparse points need platform testing. Firewall or TLS configuration plays no part in snapshot publication. |
| Confinement | Relative names use the G2-B ASCII grammar. `lstat`, canonical paths, inode and device checks, single-link regular files and no-follow opens where supported catch observable aliases, links, replacements and mount crossings. Absolute paths and overlaps are refused. Parent aliases with equivalent observable identity are rejected. Same-device bind mounts of subtrees, deceptive reparse points and concurrent path substitution remain outside the trust boundary. |
| Overwrite and cleanup | The store-wide lease, exclusive creates, verified vacancy and same-device rename protect previous generations under cooperating writers. There is no recursive production cleanup, age-based lock expiry, retention or recovery command. Inspection retains unconfirmed artifacts. |
| Integrity | Copy-time SHA-256 is compared with staged bytes and then with a fresh verification pass. The verifier checks exact file set, lengths, digests, manifest V1, directory layout and pinned Firebase envelope. A so-modified manifest and payload can be internally consistent if the baseline is untrusted. This provides checksums with no proof of origin or native import qualification. |
| Local exposure | The lock has only a random token. Staging and managed directories request mode 0700, created files 0600. No command shell, Firebase process, telemetry, destination outside the store, raw exception path or export contents in results. Store bytes are sensitive and stored as ordinary native files. |
| Resource exhaustion | Depth and naming limits apply to every entry. Scan cardinality, file count and bytes are bounded. Transfer is sequential with a 64 KiB buffer and bounded descriptors. A private root can still run out of disk space and verification reads the whole export. |
| Test seam | The internal phase observer can measure or inject an error. The production path has no feature switch for omitting validation and no public fault flag. Tests using direct filesystem mutations work only in disposable fixtures. |

Trust assumes ownership, genuine completed source exports, local filesystem
semantics and cooperating processes. A successful result does not grant
authorization to directly import or modify a published generation.
