# Performance comparison

Five alternating baseline and G3 calls per command and fixture. Every call
ran a fresh Node 24.22.3 process against the same synthetic V1 snapshot on
Linux x86-64 overlayfs. Time includes process startup and the same observer
for both builds. Memory is median process peak RSS. File counts include
the two Firebase metadata files.

| Fixture (files, total bytes) | Verify ms base → G3 | Restore ms base → G3 | Verify KiB base → G3 | Restore KiB base → G3 |
| --- | ---: | ---: | ---: | ---: |
| Small (3, 4,300) | 96.50 → 89.91 | 119.96 → 115.09 | 39,376 → 39,372 | 40,652 → 40,656 |
| Many (302, 153,804) | 292.48 → 293.32 | 1,028.79 → 1,153.88 | 44,624 → 44,112 | 50,896 → 51,024 |
| Large (5, 25,166,028) | 128.02 → 122.68 | 254.44 → 256.95 | 40,400 → 40,172 | 41,680 → 41,680 |

| Fixture | Verify lstat / realpath (both) | Restore lstat base → G3 | Restore realpath base → G3 | Verify read / write bytes (both) | Restore read / write bytes (both) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Small | 104 / 81 | 272 → 285 | 173 → 183 | 4,114 / 0 | 12,342 / 4,114 |
| Many | 2,900 / 1,068 | 8,630 → 8,957 | 3,418 → 3,443 | 153,618 / 0 | 460,854 / 153,618 |
| Large | 136 / 99 | 364 → 381 | 227 → 239 | 25,165,842 / 0 | 75,497,526 / 25,165,842 |

The byte counters cover handles under `firestore_export/`, including the
binary metadata. They exclude the top-level envelope, manifest and lock I/O.
The observer counts selected JavaScript filesystem calls. These counts are
separate from kernel syscalls and physical disk traffic. On 302 files the
median recovery latency increased by 12.2%, with 327 extra lstats and 25
extra realpaths. Peak RSS varied little and payload volume matched in each
case. The timing spread, shared host, hot fixtures and small sample
prevent extrapolation to real NTFS, network filesystems or native restores.

Build both checked-out revisions. Use an absolute or relative path to each
CLI from the G3 checkout. No emulator is required.

```sh
node docs/g3/benchmark.mjs /path/to/base/dist/cli/bin.js dist/cli/bin.js 5
```
