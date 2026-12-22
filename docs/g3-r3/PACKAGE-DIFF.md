# Complete package comparison

The authenticated private G3-R2 tarball has 46 files and 42,660 bytes.
The R3 candidate has 47 files and 44,865 bytes. The comparison examined
all members, raw file mode, size, and SHA-256 of each member.

- 37 members are identical. This includes all 20 production JavaScript
  files, the executable mode, license, code of conduct, and synthetic setup.
- Five members changed: package.json, README, SECURITY, CHANGELOG and
  the Brazilian Portuguese quickstart.
- Four G3-R2 documents were replaced in the allowlist by their G3-R3
  release readiness, compatibility, Windows and security-channel
  counterparts. One detailed downgrade document was added.
- The prior package metadata proves `private: true`. The candidate replaces
  the private flag with public access and the preview tag. The package
  name, version, license, bin, engine range, scripts, and dependencies
  otherwise agree after accounting for the curated documentation allowlist.

Use `python3 regression/g3-r3/package-diff.py <private.tgz> <candidate.tgz>`
for the complete TSV, which is also delivered externally in the ZIP.
