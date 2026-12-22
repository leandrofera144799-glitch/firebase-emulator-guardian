import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const [checkout, parent] = process.argv.slice(2);
if (!checkout || !parent) throw new Error('Usage: node cli-smoke.mjs <built-checkout> <existing-disposable-parent>');
const bin = resolve(checkout, 'dist/cli/bin.js');
const envelope = resolve(checkout, 'test/fixtures/firebase-export-metadata.json');

test('independent CLI smoke exercises publication, integrity and disposable restore', async (t) => {
  const cwd = await mkdtemp(join(resolve(parent), 'guardian-cli-smoke-'));
  t.after(() => rm(cwd, { recursive: true }));
  const run = (...args) => {
    const result = spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', timeout: 15000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  };
  const json = (...args) => {
    const call = run(...args, '--config=guardian.json', '--json');
    assert.equal(call.stderr, '');
    const output = JSON.parse(call.stdout);
    assert.equal(output.exitCode, call.status);
    assert.equal(output.schemaVersion, 1);
    return output;
  };
  assert.equal(run('--version').status, 0);
  assert.match(run('--help').stdout, /Usage:/);
  for (const path of ['store', 'exports/completed export/firestore_export', 'recovery']) {
    await mkdir(join(cwd, path), { recursive: true, mode: 0o700 });
  }
  await writeFile(join(cwd, 'firebase.json'), '{}\n');
  await writeFile(join(cwd, 'guardian.json'), JSON.stringify({
    schemaVersion: 1, projectId: 'demo-guardian', firebaseConfig: 'firebase.json', backupRoot: 'store',
  }));
  const source = join(cwd, 'exports', 'completed export');
  await copyFile(envelope, join(source, 'firebase-export-metadata.json'));
  await writeFile(join(source, 'firestore_export', 'firestore_export.overall_export_metadata'), 'synthetic fixture');
  const backupArgs = ['backup', '--source=exports/completed export', '--project=demo-guardian', '--java=25',
    '--confirm-complete-quiescent'];
  assert.equal(json(...backupArgs, '--dry-run').result.preconditions, 'observed');
  const ids = [];
  for (let i = 0; i < 2; i++) {
    const { exitCode, result, diagnostic } = json(...backupArgs);
    assert.equal(result.publication, 'published');
    if (process.platform === 'win32') {
      assert.equal(exitCode, 6);
      assert.equal(diagnostic.code, 'IO_FAILED');
      assert.equal(result.status, 'published-durability-incomplete');
      assert.equal(result.durability, 'incomplete');
      assert.deepEqual(result.issues, [{ step: 'post-directory-sync', code: 'IO_FAILED', detail: 'directory-sync-unavailable' }]);
    } else {
      assert.equal(exitCode, 0);
      assert.equal(result.status, 'published');
      assert.equal(result.durability, 'confirmed');
    }
    assert.equal(json('doctor').result.store.lock, 'absent');
    assert.match(result.snapshotId, /^\d{8}T\d{6}Z-[a-f0-9]{16}$/);
    ids.push(result.snapshotId);
  }
  assert.equal(new Set(ids).size, 2);
  assert.deepEqual(json('list').result.snapshots.map(({ snapshotId }) => snapshotId).sort(), ids.toSorted());
  for (const id of ids) assert.equal(json('verify', '--snapshot=' + id).result.integrity, 'verified-against-manifest');
  const id = ids[0];
  assert.equal(json('restore', '--snapshot=' + id, '--destination=recovery/trial',
    '--confirm-disposable').result.status, 'prepared');
  const manifest = JSON.parse(await readFile(join(cwd, 'store', 'snapshots', id, 'manifest.json'), 'utf8'));
  for (const file of manifest.files) {
    const restored = await readFile(join(cwd, 'recovery', 'trial', 'export', file.path));
    assert.deepEqual(restored, await readFile(join(source, file.path)));
    assert.equal(createHash('sha256').update(restored).digest('hex'), file.sha256);
  }
  t.diagnostic('Two explicit backups, list, verify, lease release and restore passed with synthetic bytes');
});
