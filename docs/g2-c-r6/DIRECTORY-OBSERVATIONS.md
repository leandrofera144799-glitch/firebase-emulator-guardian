# Directory observations during verification

`scanExport` uses the opening observation in `Directory.stats` before
enumeration, at the end of enumeration and in the tree retained for later
integrity checks. `requireUnchanged` compares identity, mode, link count,
size, modification time and change time. The published generation's
opening observation also precedes enumeration of its layout.

In a stable published generation, a directory already emptied by loss
of an ordinary inventoried file produces `INVENTORY_MISMATCH`. If the
missing file is the required Firestore binary, the Firebase diagnostic
`FIREBASE_BINARY_METADATA_MISSING` takes precedence. An observable change
after opening produces `UNSAFE_FILESYSTEM_ENTRY`. The
[R4 directory rules](../g2-c-r4/PUBLISHED-DIRECTORIES.md) continue to apply.

Publication intentionally populates the staging export after creating its
directory. Once copying finishes, it checks the identity of that directory
and observes its populated state before scanning it. The copied inventory
continues to be compared with the staged files. All opening checks assume
the existing private root and cooperating writers.
