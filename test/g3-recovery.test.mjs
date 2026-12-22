import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../dist/cli/bin.js', import.meta.url));
const preload = fileURLToPath(new URL('../docs/g3/recovery-faults.mjs', import.meta.url));
const envelope = await readFile(new URL('./fixtures/firebase-export-metadata.json', import.meta.url));
const snapshotId = '20261221T140500Z-27d5ea2a16b64f8a';
const payload = Buffer.from('synthetic recovery data');
const files = new Map([
  ['firebase-export-metadata.json', envelope],
  ['firestore_export/data', payload],
  ['firestore_export/firestore_export.overall_export_metadata', Buffer.from('metadata placeholder')],
]);

async function workspace(t) {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'guardian-g3-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const snapshot = join(root, 'store', 'snapshots', snapshotId);
  const source = join(snapshot, 'export');
  await mkdir(join(source, 'firestore_export'), { mode: 0o700, recursive: true });
  await mkdir(join(root, 'recovery'), { mode: 0o700 });
  await writeFile(join(root, 'guardian.json'), JSON.stringify({
    schemaVersion: 1, projectId: 'demo-guardian', firebaseConfig: 'firebase.json', backupRoot: 'store',
  }));
  const manifest = JSON.stringify({
    schemaVersion: 1, snapshotId, completedAt: '2026-12-21T14:05:01.123Z',
    projectId: 'demo-guardian', scope: 'firestore-default-native',
    producer: {
      guardianVersion: '0.1.0', nodeVersion: '24.22.3', javaVersion: '25',
      firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0',
    },
    files: Array.from(files, ([path, bytes]) => ({
      path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
    })),
  });
  for (const [path, bytes] of files) await writeFile(join(source, path), bytes);
  await writeFile(join(snapshot, 'manifest.json'), manifest);

  async function originalIntact() {
    assert.equal(await readFile(join(snapshot, 'manifest.json'), 'utf8'), manifest);
    for (const [path, bytes] of files) assert.deepEqual(await readFile(join(source, path)), bytes);
  }

  function restore(name = 'trial', scenario = '', json = true) {
    const result = spawnSync(process.execPath, [ ...(scenario ? ['--import', preload] : []), cli,
      'restore', '--config=guardian.json', '--snapshot=' + snapshotId,
      '--destination=recovery/' + name, '--confirm-disposable', ...(json ? ['--json'] : []),
    ], { cwd: root, env: { ...process.env, GUARDIAN_G3_TEST_SCENARIO: scenario }, encoding: 'utf8', timeout: 5000 });
    assert.ifError(result.error);
    return result;
  }

  return { root, originalIntact, restore };
}

for (const [scenario, expected] of [
  ['exposure-missing', 'displaced'],
  ['exposure-content', 'export'],
  ['exposure-extra', 'marker'],
]) {
  test('G3 detects ' + scenario + ' and preserves the affected destination and lease', async (t) => {
    const f = await workspace(t);
    const run = f.restore('trial', scenario);
    assert.equal(run.status, 6);
    assert.equal(run.stderr, '');
    const { result, diagnostic } = JSON.parse(run.stdout);
    assert.equal(result.status, 'inspection-required');
    assert.equal(result.preparation, 'unknown');
    assert.equal(result.integrity, 'unconfirmed');
    assert.equal(result.lock, 'retained');
    assert.deepEqual(result.issues, [{ step: 'confirm-exposure', code: 'UNSAFE_FILESYSTEM_ENTRY', exitCode: 2 }]);
    assert.equal(diagnostic.code, 'IO_FAILED');
    assert.ok(!run.stdout.includes(f.root));
    const destination = join(f.root, 'recovery', 'trial');
    assert.ok((await readdir(destination)).includes(expected));
    assert.ok((await readdir(join(f.root, 'store'))).includes('.lock'));
    assert.equal(f.restore('another').status, 4);
    await f.originalIntact();
  });
}

test('G3 reports exposure ambiguity in text without private detail', async (t) => {
  const f = await workspace(t);
  const run = f.restore('trial', 'exposure-extra', false);
  assert.equal(run.status, 6);
  assert.match(run.stderr, /^IO_FAILED:/);
  assert.equal(JSON.parse(run.stdout).preparation, 'unknown');
  assert.ok(!(run.stdout + run.stderr).includes(f.root));
  await f.originalIntact();
});

test('G3 preserves verified bytes and refuses to reuse an occupied destination', async (t) => {
  const f = await workspace(t);
  const first = f.restore();
  assert.equal(first.status, 0, first.stderr);
  const { result } = JSON.parse(first.stdout);
  assert.equal(result.lock, 'released');
  assert.equal(result.nativeRecovery, 'not-qualified');
  assert.equal(f.restore().status, 6);
  for (const [path, bytes] of files) {
    assert.deepEqual(await readFile(join(f.root, 'recovery', 'trial', 'export', path)), bytes);
  }
  await f.originalIntact();
});

test('G3 write sync failure cleans the owned reservation without replay', async (t) => {
  const f = await workspace(t);
  const run = f.restore('trial', 'sync-failed');
  assert.equal(run.status, 6);
  const { result } = JSON.parse(run.stdout);
  assert.equal(result.preparation, 'not-prepared');
  assert.equal(result.lock, 'released');
  assert.deepEqual(await readdir(join(f.root, 'recovery')), []);
  await f.originalIntact();
});

test('G3 unconfirmed lease release preserves the otherwise prepared copy', async (t) => {
  const f = await workspace(t);
  const run = f.restore('trial', 'release-failed');
  assert.equal(run.status, 4);
  const { result } = JSON.parse(run.stdout);
  assert.equal(result.status, 'inspection-required');
  assert.equal(result.preparation, 'prepared');
  assert.equal(result.lock, 'unconfirmed');
  assert.deepEqual(await readFile(join(f.root, 'recovery', 'trial', 'export', 'firestore_export', 'data')), payload);
  assert.equal(f.restore('another').status, 4);
  await f.originalIntact();
});

test('G3 POSIX process interruption retains incomplete staging and blocks replay', {
  skip: process.platform === 'win32',
}, async (t) => {
  const f = await workspace(t);
  const run = f.restore('trial', 'pending-interruption');
  assert.equal(run.signal, 'SIGKILL');
  assert.equal(run.stdout, '');
  assert.deepEqual(await readdir(join(f.root, 'recovery', 'trial')), ['.preparing']);
  assert.equal(f.restore('another').status, 4);
  assert.deepEqual(await readdir(join(f.root, 'recovery')), ['trial']);
  await f.originalIntact();
});
