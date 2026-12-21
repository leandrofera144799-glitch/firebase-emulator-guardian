# Reproduce the native round trip

Use a clean Linux workstation with Python 3.10 or later, Node 24 LTS, JDK 25, and access to the public npm registry and the Firebase artifact URL. The harness uses POSIX process groups and was exercised on Linux. Choose a private local work directory outside the Git checkout and supply its absolute path as `SPIKE_WORK`. Run the following commands from the repository root. Use `JAVA25_BIN` for the absolute path to the Java 25 executable.

```sh
mkdir -p "$SPIKE_WORK/toolchain" "$SPIKE_WORK/artifacts"
npm --cache "$SPIKE_WORK/npm-cache" install --prefix "$SPIKE_WORK/toolchain" \
  --save-exact --no-audit --no-fund firebase-tools@16.0.1

curl --fail --location \
  https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.23.0.jar \
  --output "$SPIKE_WORK/artifacts/cloud-firestore-emulator-v1.23.0.jar"

python3 docs/g2-a/scripts/spike.py \
  --node "$(command -v node)" \
  --cli "$SPIKE_WORK/toolchain/node_modules/firebase-tools/lib/bin/firebase.js" \
  --java "$JAVA25_BIN" \
  --jar "$SPIKE_WORK/artifacts/cloud-firestore-emulator-v1.23.0.jar" \
  --work "$SPIKE_WORK/drills" \
  --report "$SPIKE_WORK/result.json"
```

Alternatively, supply an existing verified copy of the exact Firebase JAR. The harness checks pinned size and SHA-256 before copying it into a fresh cache. The Firebase CLI package version is exact. npm may select different transitive versions on later installs, so retain the generated lockfile and use `npm ci` from that toolchain directory for repeats with identical dependency resolution. Use a new report filename for each run. TLS and npm integrity checks stay enabled.

The drill creates a distinct `demo-` project, loopback-only Firestore and Hub listeners, two synthetic documents, and separate per-run config, cache, home and temp directories. Its child environment does not inherit credentials, Firebase account config, or proxy variables. Use a network-isolated host or an outbound-deny policy for the execution phase when available. The harness calls the public Firebase CLI for export and import and the public Firestore REST document API on loopback for writes and readback. Fixture rules allow access only to the fixture collection. Run on a trusted machine with exclusive access to the test directory.

The positive test creates an empty-database export, then two exports with different values for the same document IDs. The first export path contains a space and an accented character. After normal shutdown, a new process imports a materialized copy whose path includes a space and Unicode. Both document IDs must return the exact older string, integer and boolean fields. A separate process is force-killed after an export is already complete and recovery is retried. Compare the stored generations before and after by SHA-256.

Read individual outcomes, not just the final process status. The bad-import probes report `FAIL` if Firebase accepts an invalid-looking export or ignores it and opens an empty database. This is useful evidence for the Guardian boundary. The script exits nonzero on incomplete or failed checks. The report captures tool versions, status, durations, export inventory, and aggregate child CPU time and high-water RSS as reported by POSIX `getrusage`. On Linux the RSS unit is KiB. It does not measure the peak sum of live descendants. The native timing and backup size fields are absent in the blocked run because no snapshot was produced.

Private raw CLI logs remain in the per-run directory. Review before sharing. The committed evidence is the preflight report and sanitized excerpts only.
