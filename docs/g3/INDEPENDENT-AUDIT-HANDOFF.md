# Independent audit handoff

1. Check the external SHA-256 transfer manifest and the base
   `748acbeffe2a4069a9b1b4fb6023386578b2400b`. Verify the bundle in a
   disposable Git repo with that base. Confirm the candidate tree and direct
   parent with the delivered Git metadata.
2. On a disposable base checkout, run `git apply --check` and apply the full
   patch into the index with `git apply --index --binary`. Compare
   `git write-tree` with the candidate tree. Run `git apply --check -R --index`
   and reverse the patch. Confirm the original base tree.
3. Rebuild and run the official tests with the pinned dependencies.
   The new child-process tests require only Node and an isolated temp root.
   Reproduce errors around the final rename and check that a later attempt
   stays blocked by an unresolved lease.
4. Check the seven historical manifests and the G3 source manifest using
   Git blob bytes. Replay the [benchmark](PERFORMANCE-COMPARISON.md) without
   competing filesystem-heavy jobs and record environment differences.
5. Preserve all platform and native qualification limits in the
   [test matrix](TEST-MATRIX.md). Review G3 as a candidate and keep the
   native Windows run, public preview and any integration under owner control.

## Historical blob targets

For each row, pass the path to `docs/g2-a/scripts/verify_manifest.py` with
the manifest revision and target revision shown. These abbreviated Git
object names resolve in the authenticated PR #6 tree.

| Manifest | Manifest revision | Target revision | Records |
| --- | --- | --- | ---: |
| `docs/g2-a/MANIFEST-SHA256.txt` | `aab4a37` | `aab4a37` | 13 |
| `docs/g2-a/windows/MANIFEST-SHA256.txt` | `3ef3eab` | `3ef3eab` | 11 |
| `docs/g2-a/MANIFEST-CONSOLIDATED-SHA256.txt` | `d0ffebc` | `4ca4d13` | 26 |
| `docs/g2-b-r2/MANIFEST-SHA256.txt` | `49a8ed2` | `49a8ed2` | 15 |
| `docs/g2-c/MANIFEST-SHA256.txt` | `68d94c3` | `68d94c3` | 20 |
| `docs/g2-d/MANIFEST-SHA256.txt` | `999c584` | `999c584` | 54 |
| `docs/g2-d-r2/MANIFEST-SHA256.txt` | `4903ea0` | `4903ea0` | 8 |

For the G3 changed-file manifest, pass `docs/g3/SHA256SUMS.txt` with
the G3 commit as both revisions. Its coverage is the entire patch except
the manifest itself. `ARTIFACTS.tsv` lists the source entries, with the
two inventory metadata files excluded to avoid self-reference.
