#!/usr/bin/env bash
set -eu
set -o pipefail
while read -r manifest revision target; do
  python3 docs/g2-a/scripts/verify_manifest.py --manifest "$manifest" \
    --manifest-rev "$revision" --target-rev "$target" | tail -1
done <<'MANIFESTS'
docs/g2-a/MANIFEST-SHA256.txt aab4a37 aab4a37
docs/g2-a/windows/MANIFEST-SHA256.txt 3ef3eab 3ef3eab
docs/g2-a/MANIFEST-CONSOLIDATED-SHA256.txt d0ffebc 4ca4d13
docs/g2-b-r2/MANIFEST-SHA256.txt 49a8ed2 49a8ed2
docs/g2-c/MANIFEST-SHA256.txt 68d94c3 68d94c3
docs/g2-d/MANIFEST-SHA256.txt 999c584 999c584
docs/g2-d-r2/MANIFEST-SHA256.txt 4903ea0 4903ea0
docs/g3/SHA256SUMS.txt 3b8943e 3b8943e
MANIFESTS
