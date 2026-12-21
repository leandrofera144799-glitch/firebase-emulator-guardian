# Synthetic fixture performance

Run `npm run build` and `node docs/g2-c/benchmark.mjs` from a private
checkout on a local filesystem. The runner creates its synthetic fixture and
a fresh store per sample. It reports all observations and removes its own
test directory. It uses a small fixture with an empty file and nested
directories, a many-small-files fixture and a three-payload large-file
fixture. The two required Firebase metadata files are included in every row.

Measured on Debian 13 x86-64, overlayfs and Node 24.22.3. Five samples per
fixture ran serially in one Node process. Each group below is minimum,
median and maximum. The comparable runs use the same fixture for each group.

| Fixture | Files | Bytes | Runs |
| --- | ---: | ---: | ---: |
| empty-and-small | 5 | 284 | 5 |
| many-small | 1,502 | 192,156 | 5 |
| few-large | 5 | 25,165,980 | 5 |

| Measurement | Empty and small | Many small | Few large |
| --- | ---: | ---: | ---: |
| Copy and file sync (ms) | 8.58 / 9.56 / 19.90 | 1504.54 / 1667.41 / 1770.34 | 104.51 / 108.47 / 114.89 |
| Independent staged hashing (ms) | 4.32 / 4.55 / 5.88 | 505.02 / 552.65 / 645.65 | 24.38 / 26.86 / 27.22 |
| Stage verification (ms) | 6.36 / 6.98 / 7.47 | 492.53 / 620.48 / 668.29 | 25.77 / 28.33 / 41.08 |
| Publication checks and rename (ms) | 1.78 / 1.85 / 2.18 | 30.60 / 36.36 / 38.79 | 1.48 / 1.64 / 2.32 |
| Total through release (ms) | 33.60 / 34.63 / 54.52 | 2658.59 / 3002.87 / 3165.96 | 168.18 / 176.55 / 187.66 |
| Observed process RSS (MiB) | 40.17 / 41.67 / 42.29 | 69.65 / 110.12 / 117.32 | 116.40 / 116.40 / 141.32 |
| Five overlapping contenders rejected (ms) | 1.93 / 2.24 / 2.49 | 1.53 / 1.76 / 2.74 | 1.56 / 1.92 / 4.86 |

The publication interval includes the last identity and vacancy checks and
ends at successful rename. The total includes setup, checks, synchronization
and release. The overlapping contenders share one process and a pre-held
lease. Independent process behavior is exercised in the test matrix.

RSS is the largest sample seen at 5 ms intervals and at the end of each
operation. Samples include the Node runtime, fixture preparation and heap
retained from earlier runs. This is an observed process value rather than a
per-operation allocation measurement. Data reads and writes use a 64 KiB
buffer and run serially. Directory and inventory metadata are bounded and
kept in memory. File sync and path inspection are visible costs for many
small files. The run measured no historical baseline, cold-cache profile or
native Firebase performance.
