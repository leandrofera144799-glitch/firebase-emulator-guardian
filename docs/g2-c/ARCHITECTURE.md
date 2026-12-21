# Snapshot storage architecture

The store publishes new generations from an explicitly authorized, completed
Firestore export. The caller must establish that the producer has finished and
that the source is quiescent. The source and store must be existing, absolute,
canonical and private directories. G2-B and R2 govern object shape, numeric
tokens, versions, diagnostics and relative paths. In particular, configured paths
remain rooted relative to the G2-B configuration directory.

```text
<store>/
  .lock/owner
  staging/<32 lowercase hex operation ID>/export/
  snapshots/<V1 snapshot ID>/
    manifest.json
    export/
      firebase-export-metadata.json
      firestore_export/...
```

G1 supplies the staging, snapshots and generation layout. G2-C chooses
`.lock/owner` for exclusive ownership and uses the same operation ID for the
staging directory. The store root may begin empty. Creation of managed areas
takes place under the lease. Unknown names at the store root fail closed.
Prior generations and orphaned staging entries remain in place.

| Module | Responsibility |
| --- | --- |
| `src/filesystem/rooted-directory.ts` | Canonical and private root checks, ordinary directory identity, confined child names and directory synchronization. |
| `src/store/lock.ts` | Exclusive leases and ownership checks. |
| `src/store/export-tree.ts` | Bounded walk, stable streamed reads, exclusive copies and a journal of owned entries. |
| `src/store/snapshot-store.ts` | Transaction, commit boundary, internal results and locked published verification. |
| G2-B domain and Firebase adapter | Manifest, inventory, version, rooted file and pinned Firebase envelope validation. |

The inventory contains the upstream envelope and all regular files in
`firestore_export/`. The sibling Guardian manifest is outside that inventory.
G2-C rejects empty subdirectories because V1 can bind only files. The
documented two-file empty Firestore database export still has both nonempty
metadata files and fits the layout. Only the JSON envelope is interpreted.
Verification and future native importability remain separate gates.
