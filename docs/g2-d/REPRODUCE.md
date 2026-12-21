# Reproduce the candidate and evidence

From a private POSIX workspace with Git, Python 3 and Node 24, use the
bundle and evidence metadata. The bundle contains the full reachable
history of the candidate branch, so an existing checkout is optional.

```sh
git clone -b guardian/g2-d-operational-cli /path/to/guardian-g2-d.bundle review
cd review
git show -s --format='%H%n%T%n%P%n%an <%ae>' HEAD
git bundle verify /path/to/guardian-g2-d.bundle
git fsck --full --strict
sha256sum -c docs/g2-d/MANIFEST-SHA256.txt
cache="$(mktemp -d)"
npm ci --ignore-scripts --cache "$cache"
npm run build
npm run typecheck
npm test
node --test test/operational-cli.test.mjs
node --test --test-name-pattern='real process interruption at' test/snapshot-store.test.mjs
npm pack --dry-run --ignore-scripts --json --cache "$cache"
npm audit --ignore-scripts --json --cache "$cache"
git diff --check HEAD^ HEAD
```

Direct the user guide's synthetic workflow at a fresh workspace for CLI smoke.
The benchmark can compare with a built archive of the authenticated parent.

```sh
base="$(mktemp -d)"
git archive cfdb3e7f0bf4e1dc336cdd359d0034b714113920 | tar -xf - -C "$base"
npm --prefix "$base" ci --ignore-scripts --cache "$cache"
npm --prefix "$base" run build
node docs/g2-d/benchmark.mjs "$base/dist/store/snapshot-store.js" 5
```

The G2-D manifest covers the runtime sources, tests and fixtures, G2-D
documents and reproducibility tools, README, license, and package/build
inputs. The manifest itself, historical documents, build outputs, Git
metadata, and external delivery artifacts are outside that scope. Historical
manifests are independently checked against their canonical Git blobs.
On a checkout with line ending conversion, use the historical Git blob
verifier with both revisions set to the candidate commit.
