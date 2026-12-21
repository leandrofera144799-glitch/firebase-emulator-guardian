# Published directory diagnostics

The published verifier first parses the V1 manifest. The Firebase layout
still permits only the envelope and the Firestore directory at the export
root. During a published scan, an empty directory is explainable only if
its exact path is an ancestor of an inventory entry. Any other empty
directory fails with `FIREBASE_METADATA_INVALID`. A nonempty unexpected
directory fails through its unexpected file descendants or the root
layout check. A published generation with an empty directory cannot pass
both the layout and exact file-inventory checks.

The scan checks identities, links and aliases before evaluating the
empty-directory layout. With that layout established, the Firebase
envelope and then its required binary take precedence over an ordinary
file-inventory mismatch. The verifier checks the observed export and
manifest again before reporting absence or an inventory mismatch. These
checks use the existing private-root and cooperating-writer assumptions.

| Published observation | Code | Exit |
| --- | --- | --- |
| An inventoried ordinary file is absent, leaving its directory empty | `INVENTORY_MISMATCH` | 3 |
| The envelope is absent | `FIREBASE_METADATA_MISSING` | 3 |
| The required binary is absent, leaving the Firestore directory empty | `FIREBASE_BINARY_METADATA_MISSING` | 3 |
| An extra empty directory is present | `FIREBASE_METADATA_INVALID` | 3 |
| An observed entry changes identity or disappears during verification | `UNSAFE_FILESYSTEM_ENTRY` | 2 |

The source, copy and staging flow uses the strict scan and rejects empty
directories. The [R2 verification and release error contract](../g2-c-r2/DIAGNOSTICS.md)
continues to apply.
