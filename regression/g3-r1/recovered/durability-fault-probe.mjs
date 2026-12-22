import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const [checkout, parent] = process.argv.slice(2);
if (!checkout || !parent) throw new Error('Usage: node durability-fault-probe.mjs <built-checkout> <existing-disposable-parent>');
const { publishSnapshot, verifyPublishedSnapshot } = await import(
  pathToFileURL(resolve(checkout, 'dist/store/snapshot-store.js')).href
);

test('independent pre- and post-commit directory flush faults', { skip: process.platform === 'win32' }, async (t) => {
  const dir = await fs.mkdtemp(join(resolve(parent), 'guardian-fault-probe-'));
  t.after(() => fs.rm(dir, { recursive: true }));
  const storeRoot = join(dir, 'vault');
  const exportRoot = join(dir, 'completed');
  const snapshotRoot = join(storeRoot, 'snapshots');
  await fs.mkdir(storeRoot, { mode: 0o700 });
  await fs.mkdir(join(exportRoot, 'firestore_export'), { recursive: true, mode: 0o700 });
  await fs.copyFile(resolve(checkout, 'test/fixtures/firebase-export-metadata.json'),
    join(exportRoot, 'firebase-export-metadata.json'));
  await fs.writeFile(join(exportRoot, 'firestore_export/firestore_export.overall_export_metadata'),
    Buffer.from([0, 17, 57, 255]));
  const request = { storeRoot, exportRoot, projectId: 'demo-guardian',
    sourceProducer: { javaVersion: '25', firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0' } };
  const baseline = await publishSnapshot(request);
  assert.equal(baseline.status, 'published');
  const generations = new Set([baseline.snapshotId]);
  const previousManifest = join(snapshotRoot, baseline.snapshotId, 'manifest.json');
  const original = await fs.readFile(previousManifest);
  const open = fs.open;

  for (const code of ['EPERM', 'EACCES', 'EIO']) {
    for (const [failOn, phase] of [[1, 'pre-directory-sync'], [2, 'post-directory-sync']]) {
      let attempts = 0;
      const patched = t.mock.method(fs, 'open', async (path, ...args) => {
        const handle = await open(path, ...args);
        if (path === snapshotRoot && ++attempts === failOn) {
          handle.sync = async () => { throw Object.assign(new Error('synthetic directory sync failure'), { code }); };
        }
        return handle;
      });
      syncBuiltinESMExports();
      let outcome;
      try {
        outcome = await publishSnapshot(request);
      } finally {
        patched.mock.restore();
        syncBuiltinESMExports();
      }
      assert.equal(attempts, failOn);
      assert.deepEqual(outcome.issues, [{ step: phase, code: 'IO_FAILED' }]);
      if (failOn === 1) {
        assert.equal(outcome.status, 'not-published');
        assert.equal(outcome.snapshotId, undefined);
      } else {
        assert.equal(outcome.status, 'published-durability-incomplete');
        assert.ok(outcome.snapshotId && !generations.has(outcome.snapshotId));
        assert.equal((await verifyPublishedSnapshot(storeRoot, outcome.snapshotId)).snapshotId, outcome.snapshotId);
        generations.add(outcome.snapshotId);
      }
      assert.deepEqual(await fs.readFile(previousManifest), original);
      assert.equal((await verifyPublishedSnapshot(storeRoot, baseline.snapshotId)).snapshotId, baseline.snapshotId);
      assert.deepEqual(new Set(await fs.readdir(snapshotRoot)), generations);
      assert.deepEqual(await fs.readdir(join(storeRoot, 'staging')), []);
      await assert.rejects(fs.lstat(join(storeRoot, '.lock')), { code: 'ENOENT' });
      t.diagnostic(code + ' ' + phase + ': ' + outcome.status);
    }
  }
});
