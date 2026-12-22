# Packaging validation

Linux x86-64 on overlayfs, Node 24.22.3 and npm 11.19.1. Build,
typecheck and 233 official tests passed. Six producer lease cases,
four recovered probes, 27 independent-source cases from the earlier
audit and 18 account E version cases passed separately. Seven canonical
historical manifests authenticated 147 records. The candidate's
`src/` and compiled dist match G3-R2 byte-for-byte. Lockfile and
official tests retain their exact bytes.

Two builds packed byte-for-byte identical offline tarballs. The
candidate contains 47 files, 44,865 compressed bytes and 158,954
unpacked bytes. The frozen SHA-256 is
`53df33d83c25cf535deee8787c3ec5916267875164a754d3ba9aa011d29b010b`.
See the external member inventory and full package comparison.

The real installed Linux shim completed the workflow from the frozen
tarball in a fresh offline prefix with spaces. It returned version
`0.1.0-preview.1` and the expected text and JSON diagnostics. An
independent comparison checked the restored file set, SHA-256, and
bytes against the generation and source. A recursive archive check
found 40 relative references in 23 Markdown files, with zero broken.
Npm metadata has public access, tag preview and no runtime
dependencies. No artifact was published.
