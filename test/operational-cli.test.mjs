import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmod, link, lstat, mkdir, mkdtemp, open, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseArguments } from '../dist/cli/arguments.js';
import { openPrivateDirectory } from '../dist/filesystem/rooted-directory.js';
import { acquireStoreLock } from '../dist/store/lock.js';
import { prepareRestore } from '../dist/store/snapshot-store.js';

const bin = fileURLToPath(new URL('../dist/cli/bin.js', import.meta.url));
const faultModule = new URL('../docs/g2-d/cli-faults.mjs', import.meta.url).href;
const pipeFixture = fileURLToPath(new URL('./fixtures/closed-pipe.py', import.meta.url));
const envelope = await readFile(new URL('./fixtures/firebase-export-metadata.json', import.meta.url));
const absentId = '20000101T000000Z-0000000000000000';
const metadata = 'firestore_export.overall_export_metadata';
const config = '--config=guardian.json';
const confirm = '--confirm-complete-quiescent';
const disposability = '--confirm-disposable';
const baseConfig = { schemaVersion: 1, projectId: 'demo-guardian', firebaseConfig: 'firebase.json', backupRoot: 'store' };
const posix = { skip: process.platform === 'win32' };
const digest = (value) => createHash('sha256').update(value).digest('hex');

async function fixture(t) {
  const cwd = await mkdtemp(join(realpathSync(tmpdir()), 'guardian-g2-d-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const path = (...parts) => join(cwd, ...parts);
  for (const name of ['store', 'source', 'recovery', 'source/firestore_export']) await mkdir(path(name), { mode: 0o700 });
  await writeFile(path('guardian.json'), JSON.stringify(baseConfig));
  await writeFile(path('firebase.json'), '{}\n');
  await writeFile(path('source', 'firebase-export-metadata.json'), envelope);
  await writeFile(path('source', 'firestore_export', metadata), Buffer.from([0, 1, 2]));
  await writeFile(path('source', 'firestore_export', 'payload.bin'), 'synthetic private payload');
  function invoke(args, scenario) {
    const preload = scenario ? ['--import', faultModule] : [];
    const result = spawnSync(process.execPath, [...preload, bin, ...args], {
      cwd, encoding: 'utf8', timeout: 12000, env: { ...process.env, GUARDIAN_TEST_SCENARIO: scenario ?? '' },
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null, result.stderr);
    return result;
  }
  function json(args, scenario) {
    const processResult = invoke([...args, '--json'], scenario);
    assert.equal(processResult.stderr, '');
    const value = JSON.parse(processResult.stdout);
    assert.equal(value.schemaVersion, 1);
    assert.equal(value.command, args[0]);
    assert.equal(value.exitCode, processResult.status);
    assert.ok(!processResult.stdout.includes(cwd));
    assert.ok(!processResult.stdout.includes('synthetic private'));
    return value;
  }
  const backupArgs = ['backup', config, '--project=demo-guardian', '--source=source', '--java=25.0.1+8', confirm];
  function backup(extra = [], scenario) { return json([...backupArgs, ...extra], scenario); }
  function snapshot(command, id, extra = [], scenario) {
    return json([command, config, '--snapshot=' + id, ...extra], scenario);
  }
  function restore(id, extra = [], scenario) {
    return snapshot('restore', id, ['--destination=recovery/trial', disposability, ...extra], scenario);
  }
  function list(extra = [], scenario) { return json(['list', config, ...extra], scenario); }
  async function missing(...parts) {
    await assert.rejects(() => lstat(path(...parts)), { code: 'ENOENT' });
  }
  return { path, invoke, json, backup, backupArgs, snapshot, restore, list, missing, cwd };
}

function assertPublished(outcome) {
  assert.equal(outcome.result.publication, 'published');
  if (process.platform === 'win32') {
    assert.equal(outcome.exitCode, 6);
    assert.equal(outcome.diagnostic.code, 'IO_FAILED');
    assert.equal(outcome.result.status, 'published-durability-incomplete');
    assert.equal(outcome.result.durability, 'incomplete');
    assert.deepEqual(outcome.result.issues,
      [{ step: 'post-directory-sync', code: 'IO_FAILED', detail: 'directory-sync-unavailable' }]);
  } else {
    assert.equal(outcome.exitCode, 0);
    assert.equal(outcome.result.status, 'published');
    assert.equal(outcome.result.durability, 'confirmed');
  }
  return outcome.result.snapshotId;
}

async function published(f) {
  return assertPublished(f.backup());
}

test('G2-D argument grammar, bounds and help preserve the historical envelope', async (t) => {
  const f = await fixture(t);
  for (const cmd of ['backup', 'list', 'verify', 'restore', 'doctor']) {
    const help = f.invoke([cmd, '-h']);
    assert.equal(help.status, 0);
    assert.match(help.stdout, new RegExp('Usage: firebase-emulator-guardian ' + cmd));
    assert.match(help.stdout, /Example:/);
  }
  for (const args of [
    ['backup', config, '--project=demo-guardian', '--source=source', '--java=25'],
    ['restore', config, '--snapshot=' + absentId, '--destination=recovery/trial'],
    ['verify', config, '--snapshot=' + absentId, '--dry-run'],
    ['list', config, config], ['list', config, '--limit=01'], ['list', config, '--limit'],
    ['doctor', config + '\n'], ['doctor', config, '--json=false'], ['doctor', config, '--', 'x'],
    ['doctor', '--config', 'guardian.json'],
  ]) assert.throws(() => parseArguments(args), { code: 'INVALID_ARGUMENTS' });
  assert.throws(() => parseArguments(['list', config, '--limit=10001']), { code: 'INPUT_LIMIT_EXCEEDED' });
  for (const destination of ['source/trial', 'recovery/Trial']) {
    assert.throws(() => parseArguments(['restore', config, '--snapshot=' + absentId, '--destination=' + destination, disposability]),
      { code: 'UNSAFE_PATH' });
  }
  assert.equal(f.json(['verify', config, '--snapshot=../secret']).diagnostic.code, 'UNSAFE_PATH');
});

test('G2-D nested configuration bases and read-only doctor', async (t) => {
  const f = await fixture(t);
  const cfg = f.path('configuration');
  await mkdir(cfg, { mode: 0o700 });
  await mkdir(join(cfg, 'store'), { mode: 0o700 });
  await writeFile(join(cfg, 'guardian.json'), JSON.stringify(baseConfig));
  await writeFile(join(cfg, 'firebase.json'), '{}');
  const diagnosed = f.json(['doctor', '--config=configuration/guardian.json']);
  assert.equal(diagnosed.exitCode, 0);
  assert.equal(diagnosed.result.configuration, 'valid');
  assert.equal(diagnosed.result.toolchain.node.version, process.versions.node);
  assert.deepEqual(diagnosed.result.store, { lock: 'absent', pendingStages: 0, publishedNamespace: 'absent' });
  assert.deepEqual(await readdir(join(cfg, 'store')), []);
  const noConfig = f.json(['doctor', '--config=missing.json']);
  assert.equal(noConfig.diagnostic.code, 'CONFIG_MISSING');
  assert.equal(noConfig.result.toolchain.java.version, 'unavailable');
  for (const modified of [{ ...baseConfig, projectId: 'production' }, { ...baseConfig, backupRoot: 'firebase.json/deeper' }, { ...baseConfig, token: 'redacted' }]) {
    await writeFile(f.path('guardian.json'), JSON.stringify(modified));
    const rejected = f.json(['doctor', config]);
    assert.equal(rejected.result.configuration, 'CONFIG_INVALID');
    assert.equal(rejected.exitCode, 2);
  }
});

test('G2-D backup, multiple sorted generations, verify and independent restore copy', async (t) => {
  const f = await fixture(t);
  assert.deepEqual(f.list().result.snapshots, []);
  const out = f.backup();
  const first = assertPublished(out);
  assert.equal(out.result.provenance.java.status, 'declared');
  assert.equal(out.result.provenance.firebaseCli.status, 'verified-in-envelope');
  assert.equal(out.result.provenance.sourceQuiescence, 'declared');
  const second = await published(f);
  const listed = f.list();
  assert.deepEqual(listed.result.snapshots.map((entry) => entry.snapshotId), [first, second].sort());
  assert.ok(listed.result.snapshots.every((entry) => entry.integrity === 'not-verified'));
  assert.equal(f.list(['--limit=1']).diagnostic.code, 'INPUT_LIMIT_EXCEEDED');
  assert.equal(f.snapshot('verify', absentId).diagnostic.code, 'SNAPSHOT_MISSING');
  assert.equal(f.snapshot('verify', first).result.integrity, 'verified-against-manifest');

  const prepared = f.restore(first);
  assert.equal(prepared.exitCode, 0);
  assert.equal(prepared.result.nativeRecovery, 'not-qualified');
  assert.equal(prepared.result.preparation, 'prepared');
  const manifest = JSON.parse(await readFile(f.path('store', 'snapshots', first, 'manifest.json'), 'utf8'));
  for (const entry of manifest.files) {
    const original = await readFile(f.path('source', entry.path));
    const copy = await readFile(f.path('recovery', 'trial', 'export', entry.path));
    assert.deepEqual(copy, original);
    assert.equal(digest(copy), entry.sha256);
    assert.notEqual((await lstat(f.path('recovery', 'trial', 'export', entry.path))).ino,
      (await lstat(f.path('store', 'snapshots', first, 'export', entry.path))).ino);
  }
  const existing = f.restore(first);
  assert.equal(existing.exitCode, 6);
  assert.equal(existing.result.issues[0].step, 'destination');
  assert.deepEqual(await readdir(f.path('recovery', 'trial')), ['export']);
});

test('G2-D plans leave no files, leases or processes and report blockers', async (t) => {
  const f = await fixture(t);
  const backup = f.backup(['--dry-run']);
  assert.equal(backup.result.status, 'dry-run');
  assert.equal(backup.result.preconditions, 'observed');
  assert.deepEqual(await readdir(f.path('store')), []);
  assert.deepEqual(await readdir(f.path('recovery')), []);
  const id = await published(f);
  const restore = f.restore(id, ['--dry-run']);
  assert.equal(restore.result.preconditions, 'observed');
  assert.ok(restore.result.revalidate.includes('independent copy inventory'));
  await f.missing('store', '.lock');
  await f.missing('recovery', 'trial');
  await mkdir(f.path('recovery', 'Trial'));
  assert.equal(f.restore(id, ['--dry-run']).result.preconditions, 'blocked');
  assert.deepEqual(await readdir(f.path('recovery')), ['Trial']);
});

test('G2-D list spots corruption and verify retains Firebase diagnostics', async (t) => {
  const f = await fixture(t);
  const id = await published(f);
  const generation = f.path('store', 'snapshots', id);
  await mkdir(f.path('store', 'staging', 'f'.repeat(32)));
  assert.equal(f.list().result.snapshots.length, 1);
  const envelopePath = join(generation, 'export', 'firebase-export-metadata.json');
  await rm(envelopePath);
  assert.equal(f.snapshot('verify', id).diagnostic.code, 'FIREBASE_METADATA_MISSING');
  await writeFile(envelopePath, 'malformed');
  assert.equal(f.snapshot('verify', id).diagnostic.code, 'FIREBASE_METADATA_INVALID');
  await writeFile(envelopePath, envelope);
  const binary = join(generation, 'export', 'firestore_export', metadata);
  await rm(binary);
  assert.equal(f.snapshot('verify', id).diagnostic.code, 'FIREBASE_BINARY_METADATA_MISSING');
  await writeFile(binary, '');
  assert.equal(f.snapshot('verify', id).diagnostic.code, 'FIREBASE_BINARY_METADATA_INVALID');
  await writeFile(binary, 'changed');
  assert.equal(f.snapshot('verify', id).diagnostic.code, 'INVENTORY_MISMATCH');
  assert.equal(f.list().result.snapshots[0].integrity, 'not-verified');
  await writeFile(join(generation, 'manifest.json'), 'malformed');
  assert.equal(f.list().diagnostic.code, 'MANIFEST_INVALID');
  await rm(join(generation, 'manifest.json'));
  assert.equal(f.list().diagnostic.code, 'MANIFEST_INVALID');
  await mkdir(f.path('store', 'snapshots', 'invalid-id'));
  assert.equal(f.list().diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
});

test('G2-D lock observation, contention and structured compound release failure', async (t) => {
  const f = await fixture(t);
  const id = await published(f);
  const lease = await acquireStoreLock(await openPrivateDirectory(f.path('store')));
  try {
    assert.equal(f.json(['doctor', config]).result.store.lock, 'occupied');
    assert.equal(f.snapshot('verify', id).diagnostic.state, 'occupied');
    assert.equal(f.backup(['--dry-run']).diagnostic.state, 'occupied');
    assert.equal(f.backup().diagnostic.state, 'occupied');
    assert.equal(f.restore(id).diagnostic.state, 'occupied');
  } finally {
    await lease.release();
  }
  const failed = f.snapshot('verify', absentId, [], 'release-eacces');
  assert.deepEqual(failed.diagnostic, {
    code: 'STORE_LOCKED', exitCode: 4, message: 'The snapshot store is locked.',
    state: 'unconfirmed', verification: { code: 'SNAPSHOT_MISSING', exitCode: 3 },
  });
  assert.ok(await lstat(f.path('store', '.lock', 'owner')));
});

test('G2-D rejects overlapping, linked, aliased and special entries', posix, async (t) => {
  const f = await fixture(t);
  const basic = f.backupArgs.filter((arg) => !arg.startsWith('--source='));
  assert.equal(f.json([...basic, '--source=store']).diagnostic.code, 'UNSAFE_PATH');
  assert.equal(f.json([...basic, '--source=missing']).diagnostic.code, 'IO_FAILED');
  assert.equal(f.json([...basic, '--source=recovery']).diagnostic.code, 'UNSAFE_PATH');
  await symlink(f.path('source'), f.path('source-alias'));
  assert.equal(f.json([...basic, '--source=source-alias']).diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
  const file = f.path('source', 'firestore_export', 'payload.bin');
  const alias = f.path('source', 'firestore_export', 'alias.bin');
  await link(file, alias);
  assert.equal(f.backup().diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
  await rm(alias);
  await writeFile(f.path('source', 'firestore_export', 'Payload.bin'), 'case alias');
  assert.equal(f.backup().diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
  await rm(f.path('source', 'firestore_export', 'Payload.bin'));
  const fifo = spawnSync('mkfifo', [alias], { encoding: 'utf8' });
  assert.equal(fifo.status, 0, fifo.stderr);
  assert.equal(f.backup().diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
  await rm(alias);
  await chmod(f.path('source'), 0o755);
  assert.equal(f.backup().diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
  await chmod(f.path('source'), 0o700);
  const id = await published(f);
  await symlink(f.path('source'), f.path('recovery', 'trial'));
  assert.equal(f.restore(id).result.preparation, 'not-prepared');
  assert.ok((await lstat(f.path('recovery', 'trial'))).isSymbolicLink());
  await symlink(f.path('source'), f.path('store', 'snapshots', absentId));
  assert.equal(f.list().diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
});

test('G2-D bounds config size, export file size and depth during dry run', posix, async (t) => {
  const f = await fixture(t);
  await writeFile(f.path('guardian.json'), Buffer.alloc(16 * 1024 + 1));
  assert.equal(f.backup(['--dry-run']).diagnostic.code, 'INPUT_LIMIT_EXCEEDED');
  await writeFile(f.path('guardian.json'), JSON.stringify(baseConfig));
  const handle = await open(f.path('source', 'firestore_export', 'big.bin'), 'w');
  try { await handle.truncate(2 ** 40 + 1); } finally { await handle.close(); }
  assert.equal(f.backup(['--dry-run']).diagnostic.code, 'INPUT_LIMIT_EXCEEDED');
  await rm(f.path('source', 'firestore_export', 'big.bin'));
  await mkdir(f.path('source', 'firestore_export', ...Array(16).fill('depth')), { recursive: true });
  assert.equal(f.backup(['--dry-run']).diagnostic.code, 'INPUT_LIMIT_EXCEEDED');
  assert.deepEqual(await readdir(f.path('store')), []);
});

for (const [scenario, status, publication, exit] of [
  ['publish-exdev', 'not-published', 'not-published', 6],
  ['publish-post-sync', 'published-durability-incomplete', 'published', 6],
  ['publish-unknown', 'inspection-required', 'unknown', 6],
  ['publish-sigint', 'not-published', 'not-published', 130],
  ['publish-sigterm', 'published', 'published', 0],
  ['release-eacces', 'inspection-required', 'published', 4],
]) {
  test('G2-D backup boundary ' + scenario, posix, async (t) => {
    const f = await fixture(t);
    const prior = await published(f);
    const bytes = await readFile(f.path('store', 'snapshots', prior, 'manifest.json'));
    const out = f.backup([], scenario);
    assert.equal(out.exitCode, exit, JSON.stringify(out));
    assert.equal(out.result.status, status);
    assert.equal(out.result.publication, publication);
    const names = await readdir(f.path('store', 'snapshots'));
    assert.equal(names.length, publication === 'not-published' ? 1 : 2);
    if (publication !== 'not-published') assert.ok(names.includes(out.result.snapshotId));
    if (status === 'inspection-required') {
      const token = (await readFile(f.path('store', '.lock', 'owner'), 'utf8')).trim();
      assert.ok(!JSON.stringify(out).includes(token));
      assert.ok(!Object.hasOwn(out.result, 'operationId'));
    } else {
      await f.missing('store', '.lock');
    }
    assert.deepEqual(await readFile(f.path('store', 'snapshots', prior, 'manifest.json')), bytes);
    if (scenario === 'publish-exdev') assert.equal(out.result.issues[0].detail, 'cross-device');
  });
}

for (const [scenario, code, preparation] of [
  ['restore-eacces', 'IO_FAILED', 'not-prepared'],
  ['restore-exdev', 'IO_FAILED', 'not-prepared'],
  ['restore-sigterm', 'CANCELLED', 'not-prepared'],
  ['restore-sigint-after-copy', 'CANCELLED', 'not-prepared'],
  ['restore-copy-corrupt', 'INVENTORY_MISMATCH', 'not-prepared'],
  ['restore-mutate-source', 'UNSAFE_FILESYSTEM_ENTRY', 'not-prepared'],
  ['restore-unknown', 'IO_FAILED', 'unknown'],
  ['release-eacces', 'STORE_LOCKED', 'prepared'],
]) {
  test('G2-D restore boundary ' + scenario, posix, async (t) => {
    const f = await fixture(t);
    const id = await published(f);
    const out = f.restore(id, [], scenario);
    assert.equal(out.diagnostic.code, code, JSON.stringify(out));
    assert.equal(out.result.preparation, preparation);
    if (preparation === 'not-prepared') {
      await f.missing('recovery', 'trial');
      await f.missing('store', '.lock');
    } else {
      assert.ok(await lstat(f.path('store', '.lock')));
      assert.ok(await lstat(f.path('recovery', 'trial', 'export')));
    }
    assert.ok(await lstat(f.path('store', 'snapshots', id)));
  });
}

test('G2-D restore keeps its lease through copy and preserves an unowned entry on cleanup', async (t) => {
  const f = await fixture(t);
  const id = await published(f);
  const out = await prepareRestore({
    root: await openPrivateDirectory(f.path('store')), parent: await openPrivateDirectory(f.path('recovery')),
    name: 'trial', snapshotId: id, projectId: 'demo-guardian',
  }, async (step) => {
    if (step === 'copy') {
      assert.equal(f.snapshot('verify', id).diagnostic.code, 'STORE_LOCKED');
      await writeFile(f.path('recovery', 'trial', '.preparing', 'unowned'), 'retained');
      throw new Error('synthetic write failure');
    }
  });
  assert.equal(out.status, 'inspection-required');
  assert.equal(out.lock, 'released');
  assert.equal(await readFile(f.path('recovery', 'trial', '.preparing', 'unowned'), 'utf8'), 'retained');
  assert.equal(f.snapshot('verify', id).exitCode, 0);
});

test('G2-D list classifies observed published directory changes', posix, async (t) => {
  const f = await fixture(t);
  await published(f);
  assert.equal(f.list([], 'list-change').diagnostic.code, 'UNSAFE_FILESYSTEM_ENTRY');
});

test('G2-D JSON and text closed-stream handling in subprocesses', posix, async (t) => {
  const f = await fixture(t);
  for (const [mode, args, expected] of [
    ['stdout', ['doctor', config, '--json'], 6],
    ['stderr', ['verify', config, '--snapshot=' + absentId, '--json'], 3],
    ['both', ['doctor', config, '--json'], 6],
    ['stderr', ['verify', config, '--snapshot=' + absentId], 6],
  ]) {
    const result = spawnSync('python3', [pipeFixture, mode, process.execPath, bin, ...args], {
      cwd: f.cwd, encoding: 'utf8', timeout: 8000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    const out = JSON.parse(result.stdout);
    assert.equal(out.code, expected);
    if (mode === 'stdout') assert.match(out.stderr, /^IO_FAILED: A local filesystem operation failed.\n$/);
    if (expected === 3) assert.equal(JSON.parse(out.stdout).diagnostic.code, 'SNAPSHOT_MISSING');
  }
});

test('G2-D explicit project authorization and reserved recovery separation', async (t) => {
  const f = await fixture(t);
  const command = f.backupArgs.map((arg) => arg === '--project=demo-guardian' ? '--project=demo-other' : arg);
  assert.equal(f.json(command).diagnostic.code, 'CONFIG_INVALID');
  assert.deepEqual(await readdir(f.path('store')), []);
  await writeFile(f.path('firebase.json'), '{"duplicate":1,"duplicate":2}');
  assert.equal(f.backup().diagnostic.code, 'CONFIG_INVALID');
  assert.equal(f.json(['doctor', config]).result.firebaseConfig, 'CONFIG_INVALID');
  await writeFile(f.path('firebase.json'), '{}');
  const id = await published(f);
  await writeFile(f.path('guardian.json'), JSON.stringify({ ...baseConfig, projectId: 'demo-other' }));
  assert.equal(f.restore(id).diagnostic.code, 'CONFIG_INVALID');
  assert.deepEqual(await readdir(f.path('recovery')), []);
  await mkdir(f.path('recovery', 'backup'), { mode: 0o700 });
  await writeFile(f.path('guardian.json'), JSON.stringify({ ...baseConfig, backupRoot: 'recovery/backup' }));
  assert.equal(f.restore(id).diagnostic.code, 'UNSAFE_PATH');
  assert.deepEqual(await readdir(f.path('recovery', 'backup')), []);
});
