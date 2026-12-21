import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { openPrivateDirectory } from '../../dist/filesystem/rooted-directory.js';
import { acquireStoreLock } from '../../dist/store/lock.js';
import { publishSnapshot } from '../../dist/store/snapshot-store.js';

const producer = { javaVersion: '25', firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0' };
const envelope = JSON.stringify({
  version: producer.firebaseCliVersion, firestore: {
    version: producer.firestoreEmulatorVersion, path: 'firestore_export',
    metadata_file: 'firestore_export/firestore_export.overall_export_metadata',
  },
});
const sizes = [
  { name: 'empty-and-small', sizes: [0, 64, 64] },
  { name: 'many-small', sizes: Array(1500).fill(128) },
  { name: 'few-large', sizes: Array(3).fill(8 * 1024 * 1024) },
];
const runs = 5;
const workspace = await mkdtemp(join(process.cwd(), '.g2-c-benchmark-'));
const output = [];
try {
  for (const { name, sizes: lengths } of sizes) {
    const exportRoot = join(workspace, name);
    await mkdir(exportRoot, { mode: 0o700 });
    const data = join(exportRoot, 'firestore_export');
    await mkdir(data);
    await writeFile(join(exportRoot, 'firebase-export-metadata.json'), envelope);
    await writeFile(join(data, 'firestore_export.overall_export_metadata'), 'a');
    for (const [index, length] of lengths.entries()) {
      const folder = join(data, 'nested', String(index % 32));
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, String(index)), Buffer.alloc(length, 0xa2));
    }
    const results = [];
    for (let run = 0; run < runs; run++) {
      const storeRoot = join(workspace, name + '-' + run);
      await mkdir(storeRoot, { mode: 0o700 });
      const t0 = performance.now();
      const steps = new Map();
      const rss0 = process.memoryUsage.rss();
      let peakRss = rss0;
      const sampler = setInterval(() => { peakRss = Math.max(peakRss, process.memoryUsage.rss()); }, 5);
      const request = { exportRoot, storeRoot, projectId: 'demo-guardian', sourceProducer: producer };
      try {
        const response = await publishSnapshot(request, (step) => {
          if (!steps.has(step)) steps.set(step, performance.now());
        });
        assert.ok(['published', 'published-durability-incomplete'].includes(response.status), JSON.stringify(response));
        const elapsed = performance.now() - t0;
        const lease = await acquireStoreLock(await openPrivateDirectory(storeRoot));
        let rejected;
        try {
          const start = performance.now();
          const responses = await Promise.all(Array.from({ length: 5 }, () => publishSnapshot(request)));
          rejected = performance.now() - start;
          assert.ok(responses.every((result) => result.issues?.[0]?.code === 'STORE_LOCKED'));
        } finally {
          await lease.release();
        }
        const time = (from, to) => steps.get(to) - steps.get(from);
        results.push({
          copyMs: time('copy', 'hash'), hashMs: time('hash', 'manifest'),
          verifyMs: time('verify', 'pre-sync'), publishMs: time('before-rename', 'after-rename'),
          totalMs: elapsed,
          peakRssMiB: Math.max(peakRss, process.memoryUsage.rss()) / 2 ** 20,
          rejectFiveMs: rejected,
        });
      } finally {
        clearInterval(sampler);
      }
    }
    const summary = {};
    for (const key of Object.keys(results[0])) {
      const values = results.map((run) => run[key]).sort((a, b) => a - b);
      summary[key] = [values[0], values[Math.floor(values.length / 2)], values.at(-1)]
        .map((value) => Number(value.toFixed(2)));
    }
    output.push({
      fixture: name, files: lengths.length + 2, bytes: lengths.reduce((sum, bytes) => sum + bytes, envelope.length + 1),
      runs, minMedianMax: summary, results,
    });
  }
  console.log(JSON.stringify(output, null, 2));
} finally {
  await rm(workspace, { recursive: true, force: true });
}
