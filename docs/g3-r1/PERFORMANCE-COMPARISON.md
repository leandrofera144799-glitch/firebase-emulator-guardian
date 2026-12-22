# Performance interpretation

| Measurement | Source | Status |
| --- | --- | --- |
| +12.2% median for a 302-file restore | Original G3, five pairs on Linux overlayfs | Historical |
| −5.8% with five pairs and +4.0% with twenty pairs | Independent G3-E | Historical; +12.2% was not reproduced |
| 327 extra lstats, 25 extra realpaths and one extra directory open, equal payload I/O | Independent G3-E | Stable observed operation counts |
| New hot-path timing | G3-R1 | NOT_RUN. Production code is byte-identical to the original G3 |

Timing changes depend on the environment and run. No speculative optimization
was introduced. The original `docs/g3/benchmark.mjs` and observer remain
reproducible for future performance work. [Original comparison](../g3/PERFORMANCE-COMPARISON.md)
