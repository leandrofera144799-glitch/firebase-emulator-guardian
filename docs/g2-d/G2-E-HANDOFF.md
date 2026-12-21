# Handoff for a future authorized gate

G2-D accepts externally completed, operator-authorized demo exports. It
preserves the upstream layout under `snapshots/<id>/export/` and the
original G2-B V1 manifest. A prepared recovery copy is in the selected
disposable destination's `export/` child after an exit-0 restore. Treat any
inspection result as a hold point. Capturing the structured result allows an
independent reviewer to correlate the preparation with the manifest and
published ID.

A future gate needs an authenticated Firestore Emulator 1.23.0 artifact in a
qualified environment, the pinned Firebase CLI and suitable Java, cold
import into a disposable demo workspace, and independent readback for both
populated and empty exports. Preserve the snapshot and source throughout
that drill. Qualify platform-specific permissions, rename and durability
behavior separately. Native Linux is blocked on the historical artifact
HTTP 403. Windows G2-D, macOS, Node 26, network filesystems and actual
power loss remain unexecuted. [Checkpoint](CHECKPOINT.md)
