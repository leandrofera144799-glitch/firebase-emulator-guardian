# Performance

Measured on Debian 13 x86-64, Linux overlayfs, Node.js 24.22.3 and npm
11.19.1. The fixture geometry matches the historical G2-C benchmark.
The comparison invokes the internal publisher built from the authenticated
parent. The operational path invokes the CLI executable. Both are fresh
Node processes. The comparison and backup order alternates across runs.
List, verify and preparation use the single published generation from each
run. Times include process startup and result serialization.

| Fixture | Files | Bytes |
| --- | ---: | ---: |
| Empty and small | 5 | 284 |
| Many small | 1,502 | 192,156 |
| Few large | 5 | 25,165,980 |

The five-sample series ran before the final CLI diagnostics and destination
constraints were fixed. It is retained alongside a final candidate repeat.
The table shows median wall time in milliseconds for the five-sample series.
Raw observations and min/median/max values are included in the evidence.

| Command | Empty and small | Many small | Few large |
| --- | ---: | ---: | ---: |
| G2-C direct publication | 409.62 | 14,276.36 | 625.31 |
| G2-D backup | 382.69 | 13,582.23 | 641.94 |
| G2-D list | 143.41 | 203.92 | 191.16 |
| G2-D verify | 195.68 | 2,912.02 | 207.71 |
| G2-D restore preparation | 308.29 | 15,134.10 | 558.31 |

Median per-process maximum RSS, in MiB, measured by
`process.resourceUsage().maxRSS` on Linux.

| Command | Empty and small | Many small | Few large |
| --- | ---: | ---: | ---: |
| G2-C direct publication | 38.97 | 64.72 | 40.45 |
| G2-D backup | 40.08 | 65.58 | 40.82 |
| G2-D list | 34.33 | 45.15 | 34.20 |
| G2-D verify | 38.58 | 51.71 | 39.45 |
| G2-D restore preparation | 39.83 | 60.63 | 40.57 |

Backup medians varied from roughly 7% below to 3% above the corresponding
G2-C direct medians. The per-fixture observed ranges overlap. This series
does not resolve a small startup or validation overhead. Many-small-files
costs reflect file synchronization, directory checks and repeated file
observations. Restore first verifies the snapshot, then copies and hashes,
then independently hashes the output. Transfers use the existing 64 KiB
streaming buffer. Directory and inventory metadata remain memory-resident
within the defined limits.

The test used warm, synthetic fixtures on a managed executor. It did not
flush OS caches, model the 1 TiB limit, measure thousands of generations in
one store, isolate storage contention, or run native Firebase workloads.
[Reproduction](REPRODUCE.md)

## Final candidate repeat

One serial sample per fixture confirmed that all benchmarks completed on the
final build. Cells report wall time in ms and peak RSS in MiB.

| Command | Empty and small | Many small | Few large |
| --- | ---: | ---: | ---: |
| G2-C direct publication | 396.98 / 39.33 | 15,929.14 / 64.76 | 979.80 / 40.12 |
| G2-D backup | 407.34 / 40.08 | 15,965.06 / 64.60 | 880.44 / 40.65 |
| G2-D list | 156.28 / 34.57 | 287.26 / 44.59 | 283.74 / 34.33 |
| G2-D verify | 129.36 / 38.58 | 3,162.12 / 52.57 | 235.65 / 39.58 |
| G2-D restore preparation | 321.10 / 39.33 | 15,473.17 / 60.74 | 693.63 / 40.09 |
