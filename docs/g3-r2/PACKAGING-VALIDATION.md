# Packaging validation

Reference Linux x86-64, overlayfs, Node 24.22.3 and npm 11.19.1. Build,
typecheck and official tests PASS 233/233 with no skips. Six producer
lease drills, four recovered probes and 27 independent-source tests
passed as separately accounted groups. npm audit observed zero advisories
for the retained locked dependencies.

The two offline pack invocations produced byte-identical
`firebase-emulator-guardian-0.1.0-preview.1.tgz`. The package has 46
members, 42,660 compressed bytes, 152,827 unpacked bytes and SHA-256
`7a222267e614bca095ec74a10ff75711f255ba8b3801417e0443ce9dbacd9730`.
The retained contents are compiled CLI, MIT license, curated support
documents and the synthetic example. Development audit sources,
logs, dependency tarballs, node_modules and caches are absent.

The exact tarball installed offline in a fresh prefix. The actual npm
POSIX shim returned `0.1.0-preview.1` and ran doctor, backup, list,
verify and restore with verified output bytes. The created V1 manifest
recorded the exact preview producer. Original V1 stable-version fixtures
continue to verify. G3-R1's stable-only parser does not accept manifests
with a preview producer. Use the candidate or a reader with compatible
producer version grammar to inspect those snapshots.

Distribution comparison with G3-R1 found differences only in
`dist/cli/bin.js` and `dist/domain/manifest.js`, plus new shared
`dist/domain/guardian-version.js`. Both earlier consumers independently
required numeric major/minor/patch, which rejected the version request
in `--version` and when validating the new snapshot producer. The shared
grammar preserves canonical stable versions and allows canonical
`-preview.N`. The producer assertion now compares to package metadata;
a directed manifest check covers both preview acceptance and invalid
preview spelling. No filesystem, backup, restore or lease paths changed.
