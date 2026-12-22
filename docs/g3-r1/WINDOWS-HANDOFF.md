# Windows handoff

Run in an owner-authorized disposable NTFS workspace. Record filesystem,
Node 24 patch, npm, Firebase CLI 16.0.1, Java 25 and the authenticated
official Firestore Emulator 1.23.0 artifact. Run `npm ci --ignore-scripts`,
`npm run typecheck`, `npm test`, `npm run test:preview` and
`npm run test:package`. Record every skip separately. The package script
checks .cmd shim presence on Windows. Manually run that installed shim
as a separate first-use check.

Then follow the [G3 native handoff](../g3/WINDOWS-HANDOFF.md) with two
populated generations and an empty fixture. Confirm incomplete placement
durability still gives IO_FAILED/6 with the published ID and preserved
data. Verify and prepare each disposable copy, cold import into a separate
local demo session and compare expected sentinel values. Track Unicode paths
and the EPERM directory-sync observation separately. The Linux synthetic
run provides neither NTFS nor power-loss evidence.
