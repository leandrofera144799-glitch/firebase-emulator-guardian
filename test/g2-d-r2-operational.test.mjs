import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const bin = fileURLToPath(new URL('../dist/cli/bin.js', import.meta.url));
const faultModule = new URL('../docs/g2-d/cli-faults.mjs', import.meta.url);
const pipeHelper = fileURLToPath(new URL('./fixtures/closed-pipe.py', import.meta.url));
const envelope = await readFile(new URL('./fixtures/firebase-export-metadata.json', import.meta.url));
const snapshotId = '20000101T000000Z-0000000000000000';
const configOption = '--config=guardian.json';
const backupArgs = ['backup', configOption, '--project=demo-guardian',
  '--source=source', '--java=25', '--confirm-complete-quiescent'];
const verifyArgs = ['verify', configOption, '--snapshot=' + snapshotId];
const ioDiagnostic = 'IO_FAILED: A local filesystem operation failed.\n';

async function fixture(t, backupRoot = 'store') {
  const root = await mkdtemp(join(realpathSync(tmpdir()), 'guardian-g2-d-r2-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const path = (...parts) => join(root, ...parts);
  for (const name of ['source/firestore_export', backupRoot]) {
    await mkdir(path(name), { recursive: true, mode: 0o700 });
  }
  await writeFile(path('source/firebase-export-metadata.json'), envelope);
  await writeFile(path('source/firestore_export/firestore_export.overall_export_metadata'), 'synthetic binary');
  async function configure(store) {
    await writeFile(path('guardian.json'), JSON.stringify({
      schemaVersion: 1, projectId: 'demo-guardian', firebaseConfig: 'firebase.json', backupRoot: store,
    }));
  }
  await writeFile(path('firebase.json'), '{}');
  await configure(backupRoot);
  function run(command, preload, close) {
    const args = [...(preload ? ['--import', preload.href] : []), bin, ...command];
    const options = {
      cwd: root, encoding: 'utf8', timeout: 12000,
      env: { ...process.env, GUARDIAN_TEST_SCENARIO: preload ? 'release-eacces' : '' },
    };
    const result = close ? spawnSync('python3', [pipeHelper, close, process.execPath, ...args], options)
      : spawnSync(process.execPath, args, options);
    assert.ifError(result.error);
    assert.equal(result.signal, null, result.stderr);
    if (close) {
      assert.equal(result.status, 0, result.stderr);
      return JSON.parse(result.stdout);
    }
    return { code: result.status, stdout: result.stdout, stderr: result.stderr };
  }
  return { root, path, configure, run };
}

async function observe(path) {
  const { ino, size, mode, ctimeNs, mtimeNs } = await lstat(path, { bigint: true });
  const info = { ino, size, mode, ctimeNs, mtimeNs };
  const stat = await lstat(path);
  if (stat.isDirectory()) {
    const children = await readdir(path);
    return { ...info, children: await Promise.all(children.sort().map(async (name) => [name, await observe(join(path, name))])) };
  }
  return { ...info, bytes: await readFile(path) };
}

function json(run) {
  assert.equal(run.stderr, '');
  const parsed = JSON.parse(run.stdout);
  assert.equal(run.code, parsed.exitCode);
  assert.equal(parsed.schemaVersion, 1);
  return parsed;
}

for (const root of ['recovery', 'recovery/configured-store', 'recovery/nested folder/configured store', 'Recovery/case store']) {
  test('G2-D-R2 F01 blocks backup and dry-run without mutation for ' + root, async (t) => {
    const f = await fixture(t, root);
    const before = await observe(f.root);
    const dry = json(f.run([...backupArgs, '--dry-run', '--json']));
    assert.equal(dry.exitCode, 2);
    assert.equal(dry.result.status, 'dry-run');
    assert.equal(dry.result.preconditions, 'blocked');
    assert.equal(dry.diagnostic.code, 'UNSAFE_PATH');
    assert.deepEqual(await observe(f.root), before);

    const real = json(f.run([...backupArgs, '--json']));
    assert.equal(real.exitCode, 2);
    assert.equal(real.result.publication, 'not-published');
    assert.deepEqual(real.result.issues, [{ step: 'preflight', code: 'UNSAFE_PATH' }]);
    assert.equal(real.diagnostic.code, 'UNSAFE_PATH');
    assert.deepEqual(await observe(f.root), before);
  });
}

test('G2-D-R2 F01 permits spaced nested configs, sources and store paths outside recovery', async (t) => {
  const f = await fixture(t, 'recovery archives/local store');
  await mkdir(f.path('workspace configuration'), { mode: 0o700 });
  for (const name of ['recovery archives', 'guardian.json', 'firebase.json']) {
    await rename(f.path(name), f.path('workspace configuration', name));
  }
  await rename(f.path('source'), f.path('workspace configuration/export data'));
  const args = [backupArgs[0], '--config=workspace configuration/guardian.json', backupArgs[2],
    '--source=export data', ...backupArgs.slice(4), '--json'];
  const before = await observe(f.root);
  assert.equal(json(f.run([...args, '--dry-run'])).result.preconditions, 'observed');
  assert.deepEqual(await observe(f.root), before);
  const real = json(f.run(args));
  assert.equal(real.result.publication, 'published');
  if (process.platform === 'win32') {
    assert.equal(real.exitCode, 6);
    assert.equal(real.diagnostic.code, 'IO_FAILED');
    assert.equal(real.result.status, 'published-durability-incomplete');
    assert.equal(real.result.durability, 'incomplete');
    assert.deepEqual(real.result.issues,
      [{ step: 'post-directory-sync', code: 'IO_FAILED', detail: 'directory-sync-unavailable' }]);
  } else {
    assert.equal(real.exitCode, 0);
    assert.equal(real.result.status, 'published');
    assert.equal(real.result.durability, 'confirmed');
  }
  assert.deepEqual((await readdir(f.path('workspace configuration/recovery archives/local store'))).sort(),
    ['snapshots', 'staging']);
  assert.deepEqual(await readdir(f.path('workspace configuration/recovery archives/local store/snapshots')), [real.result.snapshotId]);
});

test('G2-D-R2 F01 preserves overlap and confinement checks', { skip: process.platform === 'win32' }, async (t) => {
  const f = await fixture(t);
  for (const [source, code] of [['store', 'UNSAFE_PATH'], ['../source', 'UNSAFE_PATH']]) {
    for (const extra of [[], ['--dry-run']]) {
      const args = backupArgs.map((value) => value === '--source=source' ? '--source=' + source : value);
      assert.equal(json(f.run([...args, ...extra, '--json'])).diagnostic.code, code);
      assert.deepEqual(await readdir(f.path('store')), []);
    }
  }
  await symlink(f.path('store'), f.path('store alias'));
  await f.configure('store alias');
  for (const extra of [[], ['--dry-run']]) {
    assert.equal(json(f.run([...backupArgs, ...extra, '--json'])).diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
    assert.deepEqual(await readdir(f.path('store')), []);
  }
});

test('G2-D-R2 F01 preserves inspection of earlier generations under recovery', async (t) => {
  const f = await fixture(t);
  const { result: { snapshotId: id } } = json(f.run([...backupArgs, '--json']));
  await mkdir(f.path('recovery'), { mode: 0o700 });
  await rename(f.path('store'), f.path('recovery/configured-store'));
  await f.configure('recovery/configured-store');
  const generation = f.path('recovery/configured-store/snapshots', id);
  const before = await observe(generation);
  assert.equal(json(f.run([...backupArgs, '--json'])).diagnostic.code, 'UNSAFE_PATH');
  assert.equal(json(f.run(['list', configOption, '--json'])).result.snapshots[0].snapshotId, id);
  assert.equal(json(f.run(['verify', configOption, '--snapshot=' + id, '--json'])).result.integrity, 'verified-against-manifest');
  assert.equal(json(f.run(['doctor', configOption, '--json'])).result.store.lock, 'absent');
  assert.deepEqual(await observe(generation), before);
});

const compoundDiagnostic = (primary) => ({
  code: 'STORE_LOCKED', exitCode: 4, message: 'The snapshot store is locked.', state: 'unconfirmed',
  verification: { code: primary, exitCode: 3 },
});
const textDiagnostic = (primary) => [
  'STORE_LOCKED: The snapshot store is locked.', 'exitCode: 4', 'state: unconfirmed',
  'verification.code: ' + primary, 'verification.exitCode: 3', '',
].join('\n');

for (const [args, primary] of [[verifyArgs, 'SNAPSHOT_MISSING'], [['list', configOption], 'MANIFEST_INVALID']]) {
  test('G2-D-R2 F02 preserves compound text and JSON for ' + args[0], async (t) => {
    for (const jsonMode of [false, true]) {
      const f = await fixture(t);
      if (args[0] === 'list') await mkdir(f.path('store/snapshots', snapshotId), { recursive: true, mode: 0o700 });
      const out = f.run([...args, ...(jsonMode ? ['--json'] : [])], faultModule);
      if (jsonMode) {
        assert.equal(out.code, 4);
        assert.deepEqual(json(out).diagnostic, compoundDiagnostic(primary));
      } else {
        assert.deepEqual(out, { code: 4, stdout: '', stderr: textDiagnostic(primary) });
      }
      assert.deepEqual(await readdir(f.path('store/.lock')), ['owner']);
    }
  });
}

test('G2-E-R1 preloads the fault module from a file URL containing escaped characters', async (t) => {
  const f = await fixture(t);
  const localPath = f.path('fault preload #% Ω.mjs');
  await copyFile(faultModule, localPath);
  const out = f.run([...verifyArgs, '--json'], pathToFileURL(localPath));
  assert.equal(out.code, 4);
  assert.deepEqual(json(out).diagnostic, compoundDiagnostic('SNAPSHOT_MISSING'));
  assert.deepEqual(await readdir(f.path('store/.lock')), ['owner']);
});

test('G2-D-R2 F02 preserves exit 6 for a failed compound diagnostic write', { skip: process.platform === 'win32' }, async (t) => {
  for (const [closed, args, expected] of [
    ['stderr', verifyArgs, ''],
    ['stdout', [...verifyArgs, '--json'], ioDiagnostic],
    ['both', [...verifyArgs, '--json'], ''],
  ]) {
    const f = await fixture(t);
    assert.deepEqual(f.run(args, faultModule, closed), { code: 6, stdout: '', stderr: expected });
    assert.deepEqual(await readdir(f.path('store/.lock')), ['owner']);
  }
});

test('G2-D-R2 F02 does not repeat a completed backup on EPIPE', { skip: process.platform === 'win32' }, async (t) => {
  const f = await fixture(t);
  assert.deepEqual(f.run([...backupArgs, '--json'], undefined, 'stdout'), { code: 6, stdout: '', stderr: ioDiagnostic });
  assert.equal((await readdir(f.path('store/snapshots'))).length, 1);
  assert.deepEqual(await readdir(f.path('store/staging')), []);
  assert.deepEqual((await readdir(f.path('store'))).sort(), ['snapshots', 'staging']);
});
