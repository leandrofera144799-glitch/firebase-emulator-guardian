# Metadata analysis

| Check | Status | Basis |
| --- | --- | --- |
| Inspect native metadata in pinned source | PASS | Firebase CLI v16.0.1 source links below. |
| Inspect locally generated export envelope or bytes | BLOCKED | The exact Firestore artifact could not be downloaded. No exported tree exists. |
| Observe metadata drift across real versions | NOT_RUN | Requires a second qualified toolchain and native exports. |

The [v16.0.1 export implementation](https://github.com/firebase/firebase-tools/blob/v16.0.1/src/emulator/hubExport.ts) declares a top-level `firebase-export-metadata.json` with CLI version and a `firestore` section. For this pin it describes version `1.23.0`, path `firestore_export` and metadata file `firestore_export/firestore_export.overall_export_metadata`. The exporter writes the envelope after service exports succeed, then replaces the target with its staged output. These are source-derived expectations for one pin. The file shape is not a stable public API.

G2-B should keep a narrow guard for the qualified envelope, require its referenced paths to stay inside the export, reject special files and unsafe names, and independently record sizes and SHA-256 for the complete tree. Keep the binary data opaque. A valid envelope cannot prove that the bytes import or that the source contained every expected record. A fresh emulator process and sentinel readback provide that check for the test fixture.
