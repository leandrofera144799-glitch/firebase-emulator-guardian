# Packaged link validation

Run `python3 regression/g3-r2/check-packed-links.py <tarball>`. The
standard-library checker reads every Markdown member of the actual
tarball. It ignores fenced examples and external URLs. It resolves
inline destinations and reference definitions against real archive
members, checks Markdown fragments and rejects absent or escaping targets.

| Artifact | Documents | Relative references | Broken |
| --- | ---: | ---: | ---: |
| Audited G3-R1 tarball | 12 | 20 | 2 |
| G3-R2 0.1.0-preview.1 | 22 | 33 | 0 |

The G3-R1 links to `docs/g3/INDEPENDENT-AUDIT-HANDOFF.md` and
`docs/g2-a/windows/REPRODUCTION.md` now resolve using their original
versioned files. The allowlist also includes their local dependencies,
including the G3 benchmark/test notes, G2-A Windows toolchain and
tool hashes, and the linked historical G3-R1 lease procedure. Current
guides point to R2. This validates navigation inside the delivered
package; external sites were outside the offline check.
