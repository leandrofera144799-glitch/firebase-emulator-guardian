# G2-B recommendations

1. Treat a successful Linux run of the fixture harness as the first gate. Use a cache from the official Firebase distribution and validate the exact digest on every reuse. Require real export and a cold read of both sentinels before accepting the adapter assumptions.
2. Compare nonzero export results, empty results and CLI success with missing data. Preserve fixture logs locally and review the bad-import outcomes. Explicitly guard absent or malformed envelopes even if Firebase silently starts empty.
3. Qualify Windows and macOS on actual runners with the pinned toolchain. Use fixture paths with spaces and Unicode on their real filesystems. Record JDK vendor, minor version, filesystem and runner architecture.
4. Once authorized, keep public CLI execution and manifest validation at separate module boundaries. Capture fixture tests for the exact envelope. Add safe filesystem paths, locks, crash recovery and fail-closed publication under the G1 test strategy.
5. Compare complete backup generations under actual process interruption before scheduling or retention. Keep cross-version conversion and claims of power-loss durability outside the initial contract.

The blocked native round trip provides no basis to start G2-B automatically.
