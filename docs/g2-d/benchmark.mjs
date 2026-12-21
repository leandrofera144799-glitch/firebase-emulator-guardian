import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

const executable = fileURLToPath(new URL('../../dist/cli/bin.js', import.meta.url));
const baseStore = pathToFileURL(resolve(process.argv[2] ?? './dist/store/snapshot-store.js')).href;
const runs = Number(process.argv[3] ?? '5');
assert.ok(Number.isInteger(runs) && runs > 0 && runs <= 20);
const config = '--config=guardian.json';
const producer = { javaVersion: '25', firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0' };
const envelope = JSON.stringify({
  version: producer.firebaseCliVersion,
  firestore: {
    version: producer.firestoreEmulatorVersion, path: 'firestore_export',
    metadata_file: 'firestore_export/firestore_export.overall_export_metadata',
  },
});
const cases = [
  ['empty-and-small', [0, 64, 64]],
  ['many-small', Array(1500).fill(128)],
  ['few-large', Array(3).fill(8 * 1024 * 1024)],
];
const recorder = "process.on('exit', () => console.error(process.resourceUsage().maxRSS));";
const preload = '--import=data:text/javascript;base64,' + Buffer.from(recorder).toString('base64');
const baseline = `
  import { resolve } from 'node:path';
  import { publishSnapshot } from ${JSON.stringify(baseStore)};
  const result = await publishSnapshot({
    storeRoot: resolve('reference'), exportRoot: resolve('source'),
    projectId: 'demo-guardian', sourceProducer: ${JSON.stringify(producer)},
  });
  console.log(JSON.stringify(result));
`;
const parent = await mkdtemp(join(process.cwd(), '.g2-d-benchmark-'));

function measure(cwd, args) {
  const before = performance.now();
  const result = spawnSync(process.execPath, [preload, ...args], { cwd, encoding: 'utf8', timeout: 45_000 });
  const ms = performance.now() - before;
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(result.stderr, /^\d+\n$/);
  return { ms, maxRssMiB: Number(result.stderr) / 1024, output: JSON.parse(result.stdout) };
}

function cli(cwd, ...args) {
  const result = measure(cwd, [executable, ...args, config, '--json']);
  return { ms: result.ms, maxRssMiB: result.maxRssMiB, output: result.output.result };
}

function summaries(samples) {
  return Object.fromEntries(Object.keys(samples[0]).map((key) => [
    key, Object.fromEntries(['ms', 'maxRssMiB'].map((metric) => {
      const sorted = samples.map((sample) => sample[key][metric]).sort((a, b) => a - b);
      return [metric, [sorted[0], sorted[Math.floor(sorted.length / 2)], sorted.at(-1)].map((item) => +item.toFixed(2))];
    })),
  ]));
}

const results = [];
try {
  for (const [fixture, lengths] of cases) {
    const cwd = join(parent, fixture);
    await mkdir(cwd, { mode: 0o700 });
    const exportRoot = join(cwd, 'source');
    await mkdir(exportRoot, { mode: 0o700 });
    const data = join(exportRoot, 'firestore_export');
    await mkdir(data);
    await mkdir(join(cwd, 'recovery'), { mode: 0o700 });
    await writeFile(join(cwd, 'firebase.json'), '{}');
    await writeFile(join(exportRoot, 'firebase-export-metadata.json'), envelope);
    await writeFile(join(data, 'firestore_export.overall_export_metadata'), 'a');
    for (const [index, length] of lengths.entries()) {
      const folder = join(data, 'nested', String(index % 32));
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, String(index)), Buffer.alloc(length, 0xa2));
    }
    const samples = [];
    for (let run = 0; run < runs; run++) {
      const storeName = 'store-' + run;
      const reference = join(cwd, 'reference');
      await mkdir(join(cwd, storeName), { mode: 0o700 });
      await mkdir(reference, { mode: 0o700 });
      await writeFile(join(cwd, 'guardian.json'), JSON.stringify({
        schemaVersion: 1, projectId: 'demo-guardian', firebaseConfig: 'firebase.json', backupRoot: storeName,
      }));
      const direct = () => measure(cwd, ['--input-type=module', '--eval', baseline]);
      const throughCli = () => cli(cwd, 'backup', '--project=demo-guardian', '--source=source', '--java=25', '--confirm-complete-quiescent');
      let comparison;
      let backup;
      if (run % 2 === 0) {
        comparison = direct();
        backup = throughCli();
      } else {
        backup = throughCli();
        comparison = direct();
      }
      assert.equal(comparison.output.status, 'published');
      assert.equal(backup.output.status, 'published');
      const snap = '--snapshot=' + backup.output.snapshotId;
      const list = cli(cwd, 'list');
      assert.equal(list.output.snapshots.length, 1);
      const verify = cli(cwd, 'verify', snap);
      assert.equal(verify.output.status, 'verified');
      const restore = cli(cwd, 'restore', snap, '--destination=recovery/trial-' + run, '--confirm-disposable');
      assert.equal(restore.output.status, 'prepared');
      samples.push(Object.fromEntries(Object.entries({ comparison, backup, list, verify, restore })
        .map(([key, { ms, maxRssMiB }]) => [key, { ms, maxRssMiB }])));
      await rm(reference, { recursive: true });
    }
    results.push({
      fixture, runs, files: lengths.length + 2, bytes: lengths.reduce((sum, length) => sum + length, envelope.length + 1),
      minMedianMax: summaries(samples), samples,
    });
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  await rm(parent, { recursive: true });
}
