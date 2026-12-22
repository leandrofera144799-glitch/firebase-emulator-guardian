import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const [baseline, candidate, repetitions = '5'] = process.argv.slice(2);
const runs = Number(repetitions);
assert.ok(baseline && candidate && Number.isInteger(runs) && runs >= 1 && runs <= 20);
const versions = { base: resolve(baseline), g3: resolve(candidate) };
const snapshotId = '20261221T140500Z-27d5ea2a16b64f8a';
const observer = new URL('./benchmark-observer.mjs', import.meta.url).href;
const envelope = await readFile(new URL('../../test/fixtures/firebase-export-metadata.json', import.meta.url));
const root = await mkdtemp(join(await realpath(tmpdir()), 'guardian-g3-benchmark-'));

function run(base, version, command) {
  const args = [command, '--config=guardian.json', '--snapshot=' + snapshotId, '--json'];
  if (command === 'restore') args.push('--destination=recovery/trial', '--confirm-disposable');
  const started = performance.now();
  const child = spawnSync(process.execPath, ['--import', observer, versions[version], ...args], {
    cwd: base, encoding: 'utf8', timeout: 60_000,
  });
  const ms = +(performance.now() - started).toFixed(3);
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stdout + child.stderr);
  assert.equal(JSON.parse(child.stdout).result.status, command === 'verify' ? 'verified' : 'prepared');
  return { ms, ...JSON.parse(child.stderr) };
}

function summarize(samples) {
  function median(values) { return values.sort((a, b) => a - b)[Math.floor(values.length / 2)]; }
  return {
    medianMs: median(samples.map(({ ms }) => ms)),
    medianMaxRssKiB: median(samples.map(({ maxRssKiB }) => maxRssKiB)),
    counts: samples[0].counts,
    payload: samples[0].payload,
  };
}

const results = [];
try {
  for (const [caseName, sizes] of [
    ['small', [4096]], ['many', Array(300).fill(512)], ['large', Array(3).fill(8 * 1024 * 1024)],
  ]) {
    const cwd = join(root, caseName);
    const snapshot = join(cwd, 'store', 'snapshots', snapshotId);
    const exported = join(snapshot, 'export');
    await mkdir(join(exported, 'firestore_export'), { recursive: true, mode: 0o700 });
    await mkdir(join(cwd, 'recovery'), { mode: 0o700 });
    await writeFile(join(cwd, 'guardian.json'), JSON.stringify({
      schemaVersion: 1, projectId: 'demo-guardian', firebaseConfig: 'firebase.json', backupRoot: 'store',
    }));
    const files = [];
    async function fixture(path, bytes) {
      await writeFile(join(exported, path), bytes);
      files.push({ path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
    await fixture('firebase-export-metadata.json', envelope);
    await fixture('firestore_export/firestore_export.overall_export_metadata', Buffer.from('synthetic metadata'));
    for (const [index, size] of sizes.entries()) {
      const folder = 'firestore_export/group-' + (index % 16);
      await mkdir(join(exported, folder), { recursive: true });
      await fixture(folder + '/piece-' + index, Buffer.alloc(size, index % 256));
    }
    files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
    await writeFile(join(snapshot, 'manifest.json'), JSON.stringify({
      schemaVersion: 1, snapshotId, completedAt: '2026-12-21T14:05:01.123Z',
      projectId: 'demo-guardian', scope: 'firestore-default-native', files,
      producer: {
        guardianVersion: '0.1.0', nodeVersion: '24.22.3', javaVersion: '25',
        firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0',
      },
    }));
    const samples = { verify: { base: [], g3: [] }, restore: { base: [], g3: [] } };
    for (let sample = 0; sample < runs; sample++) {
      const order = sample % 2 ? ['g3', 'base'] : ['base', 'g3'];
      for (const command of ['verify', 'restore']) {
        for (const version of order) {
          samples[command][version].push(run(cwd, version, command));
          if (command === 'restore') await rm(join(cwd, 'recovery', 'trial'), { recursive: true });
        }
      }
    }
    const summary = Object.fromEntries(Object.entries(samples).map(([command, versions]) => [command,
      Object.fromEntries(Object.entries(versions).map(([version, values]) => [version, summarize(values)])),
    ]));
    results.push({ caseName, runs, files: files.length, bytes: files.reduce((sum, file) => sum + file.bytes, 0), summary, samples });
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  await rm(root, { recursive: true, force: true });
}
