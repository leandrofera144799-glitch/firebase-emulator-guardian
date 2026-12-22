import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { chmod, copyFile, link, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import fsPromises from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { LIMITS } from '../dist/domain/limits.js';
import { scanExport } from '../dist/store/export-tree.js';
import { openPrivateDirectory } from '../dist/filesystem/rooted-directory.js';
import { acquireStoreLock } from '../dist/store/lock.js';
import { publishSnapshot, verifyPublishedSnapshot } from '../dist/store/snapshot-store.js';

const { version: packageVersion } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const metadata = 'firebase-export-metadata.json';
const payload = 'firestore_export/firestore_export.overall_export_metadata';
const envelope = await readFile(new URL('./fixtures/firebase-export-metadata.json', import.meta.url));
const producer = { javaVersion: '25.0.5.1+2', firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0' };
const okay = process.platform === 'win32' ? 'published-durability-incomplete' : 'published';
const timed = { timeout: 30_000 };

function fault(code) {
  return Object.assign(new Error('private diagnostic sentinel'), { code });
}

async function fixture(t) {
  const root = await mkdtemp(join(process.cwd(), '.g2-c-test-'));
  const workers = [];
  t.after(async () => {
    for (const worker of workers) worker.child.kill();
    await Promise.all(workers.map(({ closed }) => closed));
    await rm(root, { recursive: true, force: true });
  });
  const exportRoot = join(root, 'source');
  const storeRoot = join(root, 'store');
  await mkdir(storeRoot, { mode: 0o700 });
  await mkdir(exportRoot, { mode: 0o700 });
  await mkdir(dirname(join(exportRoot, payload)));
  await writeFile(join(exportRoot, metadata), envelope);
  await writeFile(join(exportRoot, payload), Buffer.from([0, 1, 255, 0, 4]));
  return {
    root, workers, storeRoot, exportRoot,
    request: { storeRoot, exportRoot, projectId: 'demo-guardian', sourceProducer: producer },
    snapshots: join(storeRoot, 'snapshots'), staging: join(storeRoot, 'staging'), lock: join(storeRoot, '.lock'),
  };
}

async function contents(path) {
  try { return (await readdir(path)).sort(); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}

async function baseline(f) {
  const previous = await publishSnapshot(f.request);
  assert.equal(previous.status, okay, JSON.stringify(previous));
  const before = await verifyPublishedSnapshot(f.storeRoot, previous.snapshotId);
  const snapshot = join(f.snapshots, before.snapshotId);
  const manifestBytes = await readFile(join(snapshot, 'manifest.json'));
  const files = await Promise.all(before.files.map(({ path }) => readFile(join(snapshot, 'export', path))));
  return async (extra = []) => {
    assert.deepEqual(await contents(f.snapshots), [previous.snapshotId, ...extra].sort());
    assert.deepEqual(await readFile(join(snapshot, 'manifest.json')), manifestBytes);
    for (const [index, { path }] of before.files.entries()) {
      assert.deepEqual(await readFile(join(snapshot, 'export', path)), files[index]);
    }
    if (!(await exists(f.lock))) assert.deepEqual(await verifyPublishedSnapshot(f.storeRoot, previous.snapshotId), before);
    assert.deepEqual(await readFile(join(f.exportRoot, metadata)), envelope);
    assert.deepEqual(await readFile(join(f.exportRoot, payload)), Buffer.from([0, 1, 255, 0, 4]));
  };
}

async function exists(path) {
  try { await lstat(path); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

async function preparedPath(f) {
  const [name] = await contents(f.staging);
  assert.match(name, /^[a-f0-9]{32}$/);
  return join(f.staging, name);
}

async function injectAt(expected, code, request) {
  return publishSnapshot(request, (step) => { if (step === expected) throw fault(code); });
}

test('publishes only a complete generation with deterministic manifest and streaming hashes', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const empty = 'firestore_export/nested/empty';
  const binary = 'firestore_export/nested/payload';
  await mkdir(join(f.exportRoot, 'firestore_export/nested'));
  await writeFile(join(f.exportRoot, empty), '');
  const sample = Buffer.alloc(131_075, 0xd7);
  await writeFile(join(f.exportRoot, binary), sample);
  let chunks = 0;
  const result = await publishSnapshot(f.request, async (step) => {
    if (step === 'hash-chunk') chunks++;
    if (step === 'before-rename') {
      assert.equal((await contents(f.snapshots)).length, 1);
      assert.equal((await contents(f.staging)).length, 1);
      await assert.rejects(verifyPublishedSnapshot(f.storeRoot, '20260101T000000Z-0000000000000000'), { code: 'STORE_LOCKED' });
    }
  });
  assert.equal(result.status, okay, JSON.stringify(result));
  assert.ok(chunks >= 5);
  const manifest = await verifyPublishedSnapshot(f.storeRoot, result.snapshotId);
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.snapshotId, result.snapshotId);
  assert.equal(manifest.completedAt, new Date(manifest.completedAt).toISOString());
  assert.equal(manifest.snapshotId.slice(0, 15), manifest.completedAt.slice(0, 19).replaceAll(/[-:]/g, ''));
  assert.equal(manifest.scope, 'firestore-default-native');
  assert.equal(manifest.projectId, 'demo-guardian');
  assert.deepEqual(manifest.producer, { guardianVersion: packageVersion, nodeVersion: process.versions.node, ...producer });
  for (const [path, bytes] of [[empty, Buffer.alloc(0)], [binary, sample]]) {
    assert.deepEqual(manifest.files.find((entry) => entry.path === path), {
      path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  }
  assert.deepEqual(manifest.files.map(({ path }) => path), [metadata, payload, empty, binary].sort());
  const published = join(f.snapshots, result.snapshotId);
  assert.deepEqual(await contents(published), ['export', 'manifest.json']);
  assert.deepEqual(await readFile(join(published, 'manifest.json'), 'utf8'), JSON.stringify(manifest) + '\n');
  assert.deepEqual(await contents(f.staging), []);
  assert.equal(await exists(f.lock), false);
  await previous([result.snapshotId]);
});

test('serializes independent in-process store calls and reacquires after legitimate release', timed, async (t) => {
  const f = await fixture(t);
  const root = await openPrivateDirectory(f.storeRoot);
  const first = await acquireStoreLock(root);
  assert.equal((await publishSnapshot(f.request)).status, 'not-published');
  await assert.rejects(acquireStoreLock(root), { code: 'STORE_LOCKED', state: 'occupied' });
  await first.release();
  const second = await acquireStoreLock(root);
  await assert.rejects(first.release(), { code: 'STORE_LOCKED' });
  await second.assertOwned();
  await second.release();
  assert.equal((await publishSnapshot(f.request)).status, okay);
});

for (const variant of ['empty', 'corrupt', 'unknown entry', 'non-directory']) {
  test('preserves an ambiguous lock: ' + variant, timed, async (t) => {
    const f = await fixture(t);
    if (variant === 'non-directory') await writeFile(f.lock, 'unrelated');
    else await mkdir(f.lock);
    if (variant === 'corrupt') await writeFile(join(f.lock, 'owner'), '5ecret\n');
    if (variant === 'unknown entry') await writeFile(join(f.lock, 'unknown'), '5ecret');
    const result = await publishSnapshot(f.request);
    assert.equal(result.status, 'inspection-required');
    assert.deepEqual(result.issues, [{ step: 'lock', code: 'STORE_LOCKED', detail: 'lock-unconfirmed' }]);
    assert.ok(await exists(f.lock));
    assert.equal(await exists(f.staging), false);
    assert.equal(await exists(f.snapshots), false);
  });
}

test('a lease cannot remove a replaced lock or a different owner token', timed, async (t) => {
  const f = await fixture(t);
  const root = await openPrivateDirectory(f.storeRoot);
  const first = await acquireStoreLock(root);
  const aside = join(f.root, 'old-lock');
  await rename(f.lock, aside);
  const second = await acquireStoreLock(root);
  await assert.rejects(first.release(), { code: 'STORE_LOCKED' });
  await second.assertOwned();
  const replacement = 'f'.repeat(32) + '\n';
  await writeFile(join(f.lock, 'owner'), replacement);
  await assert.rejects(second.release(), { code: 'STORE_LOCKED' });
  assert.equal(await readFile(join(f.lock, 'owner'), 'utf8'), replacement);
});

for (const alias of [false, true]) {
  test('vacancy check preserves an existing ' + (alias ? 'case alias' : 'empty exact destination'), timed, async (t) => {
    const f = await fixture(t);
    const previous = await baseline(f);
    let collision;
    const result = await publishSnapshot(f.request, async (step) => {
      if (step !== 'before-rename') return;
      const staged = await preparedPath(f);
      const { snapshotId } = JSON.parse(await readFile(join(staged, 'manifest.json'), 'utf8'));
      collision = alias ? snapshotId.toUpperCase() : snapshotId;
      await mkdir(join(f.snapshots, collision));
    });
    assert.equal(result.status, 'not-published');
    assert.equal(result.issues[0].detail, 'destination-exists');
    assert.deepEqual(await contents(join(f.snapshots, collision)), []);
    assert.deepEqual(await contents(f.staging), []);
    await previous([collision]);
    assert.equal((await publishSnapshot(f.request)).status, okay);
  });
}

const preCommitFailures = [
  ['lock', 'EACCES'], ['stage', 'ENOSPC'], ['copy-chunk', 'EIO'], ['hash-chunk', 'EIO'],
  ['manifest', 'ENOSPC'], ['file-sync', 'EIO'], ['verify-chunk', 'ENOENT'], ['pre-sync', 'EIO'],
  ['pre-directory-sync', 'EIO'], ['before-rename', 'EACCES'],
];

for (const [step, code] of preCommitFailures) {
  test('precommit fault preserves source and prior publication: ' + step + '/' + code, {
    ...timed, skip: step === 'pre-directory-sync' && process.platform === 'win32',
  }, async (t) => {
    const f = await fixture(t);
    const previous = await baseline(f);
    const result = await injectAt(step, code, f.request);
    assert.equal(result.status, 'not-published');
    assert.deepEqual(result.issues, [{ step, code: 'IO_FAILED' }]);
    assert.equal(JSON.stringify(result).includes('private diagnostic sentinel'), false);
    assert.deepEqual(await contents(f.staging), []);
    assert.equal(await exists(f.lock), false);
    await previous();
    assert.equal((await publishSnapshot(f.request)).status, okay);
  });
}

test('failed owner write and cancellation during owner creation preserve the lock', timed, async (t) => {
  for (const cancel of [false, true]) {
    const f = await fixture(t);
    const previous = await baseline(f);
    const controller = new AbortController();
    const result = await publishSnapshot({ ...f.request, signal: controller.signal }, (step) => {
      if (step !== 'lock-metadata') return;
      if (cancel) controller.abort();
      else throw fault('ENOSPC');
    });
    assert.equal(result.status, 'inspection-required');
    assert.equal(result.publication, 'not-published');
    assert.deepEqual(result.issues, [{
      step: 'lock-metadata', code: 'STORE_LOCKED', detail: 'lock-unconfirmed', causeCode: cancel ? 'CANCELLED' : 'IO_FAILED',
    }]);
    assert.ok(await exists(f.lock));
    assert.deepEqual(await contents(f.lock), []);
    assert.deepEqual(await contents(f.staging), []);
    await previous();
    assert.equal((await publishSnapshot(f.request)).status, 'inspection-required');
  }
});

test('cancellation before commit cleans owned staging and preserves the baseline', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const cancellation = new AbortController();
  const result = await publishSnapshot({ ...f.request, signal: cancellation.signal }, (step) => {
    if (step === 'before-rename') cancellation.abort('private diagnostic sentinel');
  });
  assert.deepEqual(result, { status: 'not-published', issues: [{ step: 'before-rename', code: 'CANCELLED' }] });
  assert.equal(await exists(f.lock), false);
  assert.deepEqual(await contents(f.staging), []);
  await previous();
});

for (const code of ['EXDEV', 'EEXIST', 'ENOENT', 'EACCES']) {
  test('failed rename syscall preserves baseline and can be retried: ' + code, timed, async (t) => {
    const f = await fixture(t);
    const previous = await baseline(f);
    const original = fsPromises.rename;
    t.mock.method(fsPromises, 'rename', async () => { throw fault(code); });
    syncBuiltinESMExports();
    try {
      const result = await publishSnapshot(f.request);
      assert.equal(result.status, 'not-published');
      assert.equal(result.issues[0].step, 'rename');
      assert.equal(result.issues[0].code, 'IO_FAILED');
      if (code === 'EXDEV') assert.equal(result.issues[0].detail, 'cross-device');
      if (code === 'EEXIST') assert.equal(result.issues[0].detail, 'destination-exists');
    } finally {
      fsPromises.rename = original;
      syncBuiltinESMExports();
    }
    await previous();
    assert.deepEqual(await contents(f.staging), []);
    assert.equal(await exists(f.lock), false);
    assert.equal((await publishSnapshot(f.request)).status, okay);
  });
}

test('uncertain rename result retains both the published generation and the lock', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const original = fsPromises.rename;
  t.mock.method(fsPromises, 'rename', async (...args) => {
    await original(...args);
    throw fault('EIO');
  });
  syncBuiltinESMExports();
  let result;
  try {
    result = await publishSnapshot(f.request);
  } finally {
    fsPromises.rename = original;
    syncBuiltinESMExports();
  }
  assert.equal(result.status, 'inspection-required');
  assert.equal(result.publication, 'unknown');
  assert.equal(result.durability, 'unknown');
  assert.deepEqual(result.issues, [{ step: 'rename', code: 'IO_FAILED' }]);
  await previous([result.snapshotId]);
  assert.ok(await exists(join(f.snapshots, result.snapshotId, 'manifest.json')));
  assert.ok(await exists(f.lock));
  assert.deepEqual(await contents(f.staging), []);
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'STORE_LOCKED');
});

for (const step of ['after-rename', 'post-directory-sync', 'release']) {
  test('postcommit fault keeps the committed generation: ' + step, {
    ...timed, skip: step === 'post-directory-sync' && process.platform === 'win32',
  }, async (t) => {
    const f = await fixture(t);
    const previous = await baseline(f);
    const result = await injectAt(step, 'EIO', f.request);
    assert.deepEqual(result.issues.filter((entry) => entry.step === step), [{ step, code: 'IO_FAILED' }]);
    if (step === 'release') {
      assert.equal(result.status, 'inspection-required');
      assert.equal(result.publication, 'published');
      assert.equal(result.durability, process.platform === 'win32' ? 'incomplete' : 'confirmed');
      assert.ok(await exists(f.lock));
      assert.equal((await publishSnapshot(f.request)).issues[0].code, 'STORE_LOCKED');
    } else {
      assert.equal(result.status, 'published-durability-incomplete');
      assert.equal(await exists(f.lock), false);
      await verifyPublishedSnapshot(f.storeRoot, result.snapshotId);
    }
    assert.deepEqual(await contents(f.staging), []);
    await previous([result.snapshotId]);
  });
}

test('failed cleanup preserves staging for inspection while a new transaction can proceed', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const failed = await publishSnapshot(f.request, (step) => {
    if (step === 'copy-chunk') throw fault('EIO');
    if (step === 'cleanup') throw fault('EACCES');
  });
  assert.equal(failed.status, 'inspection-required');
  assert.equal(failed.publication, 'not-published');
  assert.deepEqual(failed.issues, [{ step: 'copy-chunk', code: 'IO_FAILED' }, { step: 'cleanup', code: 'IO_FAILED' }]);
  assert.deepEqual(await contents(f.staging), [failed.operationId]);
  assert.equal(await exists(f.lock), false);
  await previous();
  assert.equal((await publishSnapshot(f.request)).status, okay);
  assert.deepEqual(await contents(f.staging), [failed.operationId]);
});

test('cleanup rejects a replaced file and preserves unexpected staging entries', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const result = await publishSnapshot(f.request, async (step) => {
    if (step !== 'before-rename') return;
    const staged = await preparedPath(f);
    await rename(join(staged, 'manifest.json'), join(staged, 'unowned'));
    await writeFile(join(staged, 'manifest.json'), 'replacement');
    throw fault('EIO');
  });
  assert.equal(result.status, 'inspection-required');
  assert.equal(result.issues.at(-1).code, 'UNSAFE_FILESYSTEM_ENTRY');
  const stage = join(f.staging, result.operationId);
  assert.equal(await readFile(join(stage, 'manifest.json'), 'utf8'), 'replacement');
  assert.ok(await exists(join(stage, 'unowned')));
  assert.equal(await exists(f.lock), false);
  await previous();
});

test('rejects noncanonical, overlapping, case-aliased and unprivate roots', timed, async (t) => {
  const f = await fixture(t);
  const paths = [
    { storeRoot: 'relative' }, { exportRoot: f.exportRoot + '/../source' },
    { exportRoot: f.storeRoot }, { exportRoot: join(f.storeRoot, 'child') },
    { storeRoot: f.root }, { exportRoot: f.storeRoot.toUpperCase() },
  ];
  for (const pathsOverride of paths) {
    const result = await publishSnapshot({ ...f.request, ...pathsOverride });
    assert.equal(result.status, 'not-published');
    assert.equal(result.issues[0].code, 'UNSAFE_PATH');
  }
  if (process.getuid) {
    await chmod(f.storeRoot, 0o750);
    const result = await publishSnapshot(f.request);
    assert.equal(result.issues[0].code, 'UNSAFE_FILESYSTEM_ENTRY');
  }
  assert.deepEqual(await contents(f.storeRoot), []);
});

test('rejects a source or managed directory symlink before following it', {
  ...timed, skip: process.platform === 'win32',
}, async (t) => {
  const f = await fixture(t);
  const alias = join(f.root, 'alias');
  await symlink(f.exportRoot, alias, 'dir');
  assert.equal((await publishSnapshot({ ...f.request, exportRoot: alias })).issues[0].code, 'UNSAFE_FILESYSTEM_ENTRY');
  await symlink(f.exportRoot, f.staging, 'dir');
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'UNSAFE_FILESYSTEM_ENTRY');
  assert.deepEqual(await contents(f.exportRoot), [metadata, 'firestore_export']);
  assert.equal(await exists(f.lock), false);
});

const unsafeEntries = [
  ['link', 'UNSAFE_FILESYSTEM_ENTRY', async (path, f) => symlink(join(f.exportRoot, payload), path, 'file')],
  ['hardlink', 'UNSAFE_FILESYSTEM_ENTRY', async (path, f) => link(join(f.exportRoot, payload), path)],
  ['FIFO', 'UNSAFE_FILESYSTEM_ENTRY', async (path) => assert.equal(spawnSync('mkfifo', [path]).status, 0)],
  ['reserved', 'UNSAFE_PATH', async (path) => writeFile(join(dirname(path), 'NUL.txt'), '')],
  ['empty directory', 'FIREBASE_METADATA_INVALID', async (path) => mkdir(path)],
  ['file/directory alias', 'UNSAFE_FILESYSTEM_ENTRY', async (path) => {
    await mkdir(path + 'X');
    await writeFile(join(path + 'X', 'one'), 'contents');
    await writeFile(path + 'x', 'contents');
  }],
  ['case alias', 'UNSAFE_FILESYSTEM_ENTRY', async (path) => {
    await writeFile(path + '.Y', 'contents');
    await writeFile(path + '.y', 'contents');
  }],
];

for (const [name, code, setup] of unsafeEntries) {
  test('rejects unsafe source entry: ' + name, {
    ...timed, skip: process.platform === 'win32' && ['link', 'FIFO', 'reserved', 'file/directory alias', 'case alias'].includes(name),
  }, async (t) => {
    const f = await fixture(t);
    if (name.includes('alias') && await exists(join(f.root, 'SOURCE'))) {
      t.skip('The fixture requires a case-sensitive filesystem.');
      return;
    }
    await setup(join(f.exportRoot, 'firestore_export', 'extra'), f);
    const result = await publishSnapshot(f.request);
    assert.equal(result.status, 'not-published', JSON.stringify(result));
    assert.equal(result.issues[0].code, code);
    assert.equal(await exists(f.lock), false);
    assert.deepEqual(await contents(f.snapshots), []);
  });
}

test('rejects unknown store layout and unexpected export top-level content', timed, async (t) => {
  const f = await fixture(t);
  await mkdir(join(f.storeRoot, 'unmanaged'));
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'UNSAFE_FILESYSTEM_ENTRY');
  assert.deepEqual(await contents(f.storeRoot), ['unmanaged']);
  await mkdir(join(f.exportRoot, 'unrelated'));
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'FIREBASE_METADATA_INVALID');
});

test('rejects absent metadata, unsupported versions and path traversal in envelopes', timed, async (t) => {
  const f = await fixture(t);
  const file = join(f.exportRoot, metadata);
  await unlink(file);
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'FIREBASE_METADATA_MISSING');
  for (const badPath of ['/outside', '../outside', 'C:\\outside']) {
    const parsed = JSON.parse(envelope);
    parsed.firestore.path = badPath;
    await writeFile(file, JSON.stringify(parsed));
    assert.equal((await publishSnapshot(f.request)).issues[0].code, 'UNSAFE_PATH');
  }
  await writeFile(file, envelope.toString().replace('1.23.0', '9.99.9'));
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'FIREBASE_VERSION_UNSUPPORTED');
  await writeFile(file, envelope);
  await unlink(join(f.exportRoot, payload));
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'FIREBASE_BINARY_METADATA_MISSING');
  assert.deepEqual(await contents(f.snapshots), []);
});

test('reads explicit provenance without invoking Java or accepting extra fields or accessors', timed, async (t) => {
  const f = await fixture(t);
  let accessed = false;
  const spoofed = { ...producer, get javaVersion() { accessed = true; return '25'; } };
  for (const bad of [spoofed, { ...producer, extra: 'data' }, { ...producer, javaVersion: '' }]) {
    const result = await publishSnapshot({ ...f.request, sourceProducer: bad });
    assert.equal(result.issues[0].code, 'MANIFEST_INVALID');
  }
  assert.equal(accessed, false);
  const wrong = { ...producer, firebaseCliVersion: '14.0.0' };
  assert.equal((await publishSnapshot({ ...f.request, sourceProducer: wrong })).issues[0].code, 'FIREBASE_VERSION_UNSUPPORTED');
});

for (const phase of ['copy-chunk', 'hash-chunk', 'verify-chunk', 'before-rename']) {
  test('rejects observable byte changes during ' + phase, timed, async (t) => {
    const f = await fixture(t);
    const previous = await baseline(f);
    let changed = false;
    const result = await publishSnapshot(f.request, async (step) => {
      if (changed || step !== phase) return;
      changed = true;
      // The envelope is the first file in this fixture's traversal; changing the
      // payload also exercises the final stability check for other tree members.
      const root = phase === 'copy-chunk' ? f.exportRoot : join(await preparedPath(f), 'export');
      await writeFile(join(root, payload), Buffer.from([0, 1, 254, 0, 4]));
    });
    assert.ok(changed);
    assert.equal(result.status, 'not-published');
    assert.ok(['INVENTORY_MISMATCH', 'UNSAFE_FILESYSTEM_ENTRY'].includes(result.issues[0].code));
    if (phase === 'copy-chunk') {
      assert.deepEqual(await readFile(join(f.exportRoot, payload)), Buffer.from([0, 1, 254, 0, 4]));
      await writeFile(join(f.exportRoot, payload), Buffer.from([0, 1, 255, 0, 4]));
    }
    assert.deepEqual(await contents(f.staging), []);
    assert.equal(await exists(f.lock), false);
    await previous();
  });
}

test('incomplete staging and bytes changed before staged inventory are rejected', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  for (const missing of [false, true]) {
    const result = await publishSnapshot(f.request, async (step) => {
      if (step !== 'hash') return;
      const path = join(await preparedPath(f), 'export', payload);
      if (missing) await unlink(path);
      else await writeFile(path, Buffer.from([0, 1, 254, 0, 4]));
    });
    assert.equal(result.status, 'not-published');
    assert.ok(['INVENTORY_MISMATCH', 'FIREBASE_METADATA_INVALID'].includes(result.issues[0].code));
    assert.deepEqual(await contents(f.staging), []);
    await previous();
  }
});

const verificationCases = [
  ['missing', 'INVENTORY_MISMATCH', async (copy) => unlink(join(copy, 'export/firestore_export/data'))],
  ['additional', 'INVENTORY_MISMATCH', async (copy) => writeFile(join(copy, 'export/firestore_export/extra'), 'data')],
  ['hash', 'INVENTORY_MISMATCH', async (copy) => writeFile(join(copy, 'export/firestore_export/data'), 'DATA')],
  ['size', 'INVENTORY_MISMATCH', async (copy) => writeFile(join(copy, 'export/firestore_export/data'), 'larger data')],
  ['unexpected directory', 'UNSAFE_FILESYSTEM_ENTRY', async (copy) => mkdir(join(copy, 'unrelated'))],
  ['malformed manifest', 'MANIFEST_INVALID', async (copy) => writeFile(join(copy, 'manifest.json'), '{"invalid"')],
  ['oversized manifest', 'INPUT_LIMIT_EXCEEDED', async (copy) => writeFile(join(copy, 'manifest.json'), Buffer.alloc(LIMITS.manifestBytes + 1))],
  ['manifest id', 'MANIFEST_INVALID', async (copy) => editManifest(copy, (value) => { value.snapshotId = '20260101T000000Z-0000000000000000'; })],
  ['manifest hash', 'INVENTORY_MISMATCH', async (copy) => editManifest(copy, (value) => { value.files.at(-1).sha256 = '0'.repeat(64); })],
  ['noncanonical token', 'MANIFEST_INVALID', async (copy) => {
    const path = join(copy, 'manifest.json');
    await writeFile(path, (await readFile(path, 'utf8')).replace('"schemaVersion":1', '"schemaVersion":1e0'));
  }],
];

async function editManifest(copy, change) {
  const path = join(copy, 'manifest.json');
  const manifest = JSON.parse(await readFile(path, 'utf8'));
  change(manifest);
  await writeFile(path, JSON.stringify(manifest) + '\n');
}

for (const [name, code, mutate] of verificationCases) {
  test('published verification detects: ' + name, timed, async (t) => {
    const f = await fixture(t);
    await writeFile(join(f.exportRoot, 'firestore_export/data'), 'data');
    const result = await publishSnapshot(f.request);
    assert.equal(result.status, okay);
    await mutate(join(f.snapshots, result.snapshotId));
    await assert.rejects(verifyPublishedSnapshot(f.storeRoot, result.snapshotId), { code });
    assert.equal(await exists(f.lock), false);
    assert.ok(await exists(join(f.snapshots, result.snapshotId)));
  });
}

test('published lookup rejects absolute and traversal IDs and excludes staging', timed, async (t) => {
  const f = await fixture(t);
  const name = '20260101T000000Z-0000000000000000';
  await mkdir(join(f.staging, name), { recursive: true });
  for (const id of ['/tmp/outside', '../staging/' + name, '20260230T000000Z-0000000000000000']) {
    await assert.rejects(verifyPublishedSnapshot(f.storeRoot, id), { code: 'UNSAFE_PATH' });
  }
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, name), { code: 'SNAPSHOT_MISSING' });
  assert.ok(await exists(join(f.staging, name)));
});

test('the tree walker enforces depth, segment length and aggregate byte limits before copying', timed, async (t) => {
  const f = await fixture(t);
  const target = join(f.exportRoot, 'firestore_export');
  const deep = join(target, ...Array.from({ length: LIMITS.pathDepth }, () => 'd'));
  await mkdir(deep, { recursive: true });
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'INPUT_LIMIT_EXCEEDED');
  await rm(join(target, 'd'), { recursive: true });
  const long = join(target, 'a'.repeat(LIMITS.pathSegmentLength + 1));
  await writeFile(long, '');
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'INPUT_LIMIT_EXCEEDED');
  await unlink(long);

  const source = await openPrivateDirectory(f.exportRoot);
  const original = fsPromises.lstat;
  t.mock.method(fsPromises, 'lstat', async (path, options) => {
    const stats = await original(path, options);
    if (path === join(f.exportRoot, payload) && options?.bigint) stats.size = BigInt(LIMITS.inventoryBytes);
    return stats;
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(scanExport(source), { code: 'INPUT_LIMIT_EXCEEDED' });
  } finally {
    fsPromises.lstat = original;
    syncBuiltinESMExports();
  }
});

test('the tree walker rejects the 10,001st file before copying', timed, async (t) => {
  const f = await fixture(t);
  const original = join(f.exportRoot, metadata);
  for (let start = 0; start < LIMITS.inventoryFiles - 1; start += 64) {
    const length = Math.min(64, LIMITS.inventoryFiles - 1 - start);
    await Promise.all(Array.from({ length }, (_, index) =>
      copyFile(original, join(f.exportRoot, 'firestore_export', String(start + index)))));
  }
  assert.equal((await publishSnapshot(f.request)).issues[0].code, 'INPUT_LIMIT_EXCEEDED');
  assert.equal(await exists(f.staging), false);
});

const workerSource = `
  import { publishSnapshot } from ${JSON.stringify(new URL('../dist/store/snapshot-store.js', import.meta.url).href)};
  import { once } from 'node:events';
  const [request, barrier] = JSON.parse(process.argv[1]);
  async function wait() { await once(process, 'message'); }
  process.send({ kind: 'ready' });
  await wait();
  let paused = false;
  const result = await publishSnapshot(request, async (step) => {
    if (paused || step !== barrier) return;
    paused = true;
    process.send({ kind: 'paused', step });
    await wait();
  });
  process.send({ kind: 'result', result }, () => process.disconnect());
`;

function startWorker(f, barrier = '') {
  const child = spawn(process.execPath, ['--input-type=module', '-e', workerSource, JSON.stringify([f.request, barrier])], {
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  const messages = [];
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (data) => { stderr += data; });
  child.on('message', (message) => { messages.push(message); });
  const closed = once(child, 'close');
  const worker = {
    child, closed,
    async message(kind) {
      const matches = (message) => [].concat(kind).includes(message.kind);
      const seen = messages.find(matches);
      if (seen) return seen;
      const abort = new AbortController();
      try {
        return await Promise.race([
          (async () => {
            let message;
            do { [message] = await once(child, 'message', { signal: abort.signal }); }
            while (!matches(message));
            return message;
          })(),
          closed.then(([code, signal]) => { throw new Error('Worker closed before ' + kind + ' ' + code + ' ' + signal + '\n' + stderr); }),
          once(abort.signal, 'abort', { signal: AbortSignal.timeout(10_000) }),
        ]);
      } finally { abort.abort(); }
    },
    go() { child.send('continue'); },
  };
  f.workers.push(worker);
  return worker;
}

for (const count of [2, 5]) {
  test(count + ' independent processes contend while one holds the lock', timed, async (t) => {
    const f = await fixture(t);
    const previous = await baseline(f);
    const leader = startWorker(f, 'before-rename');
    const opponents = Array.from({ length: count - 1 }, () => startWorker(f));
    await Promise.all([leader, ...opponents].map((worker) => worker.message('ready')));
    leader.go();
    await leader.message('paused');
    for (const opponent of opponents) opponent.go();
    for (const opponent of opponents) {
      const { result } = await opponent.message('result');
      assert.deepEqual(result, { status: 'not-published', issues: [{ step: 'lock', code: 'STORE_LOCKED' }] });
      assert.deepEqual(await opponent.closed, [0, null]);
    }
    assert.equal((await contents(f.staging)).length, 1);
    await previous();
    leader.go();
    const { result } = await leader.message('result');
    assert.equal(result.status, okay, JSON.stringify(result));
    assert.deepEqual(await leader.closed, [0, null]);
    await previous([result.snapshotId]);
    const retry = startWorker(f);
    await retry.message('ready');
    retry.go();
    assert.equal((await retry.message('result')).result.status, okay);
    assert.deepEqual(await retry.closed, [0, null]);
  });
}

test('independent stores make progress simultaneously without touching each other', timed, async (t) => {
  const first = await fixture(t);
  const second = await fixture(t);
  const a = startWorker(first, 'before-rename');
  const b = startWorker(second, 'before-rename');
  await Promise.all([a.message('ready'), b.message('ready')]);
  a.go();
  b.go();
  await Promise.all([a.message('paused'), b.message('paused')]);
  const aStage = await preparedPath(first);
  const bStage = await preparedPath(second);
  assert.notEqual(aStage, bStage);
  for (const f of [first, second]) assert.deepEqual(await contents(f.snapshots), []);
  a.go();
  const { result } = await a.message('result');
  assert.equal(result.status, okay);
  assert.ok(await exists(bStage));
  assert.deepEqual(await contents(second.snapshots), []);
  b.go();
  assert.equal((await b.message('result')).result.status, okay);
  assert.deepEqual(await Promise.all([a.closed, b.closed]), [[0, null], [0, null]]);
});

for (const phase of ['lock-metadata', 'before-rename', 'after-rename']) {
  test('real process interruption at ' + phase + ' leaves inspectable state', {
    ...timed, skip: process.platform === 'win32',
  }, async (t) => {
    const f = await fixture(t);
    const previous = await baseline(f);
    const worker = startWorker(f, phase);
    await worker.message('ready');
    worker.go();
    await worker.message('paused');
    const old = await contents(f.snapshots);
    const op = await contents(f.staging);
    assert.equal(worker.child.kill('SIGKILL'), true);
    assert.deepEqual(await worker.closed, [null, 'SIGKILL']);
    assert.deepEqual(await contents(f.snapshots), old);
    assert.deepEqual(await contents(f.staging), op);
    assert.ok(await exists(f.lock));
    const blocked = await publishSnapshot(f.request);
    assert.equal(blocked.issues[0].code, 'STORE_LOCKED');
    if (phase === 'after-rename') {
      assert.equal(old.length, 2);
      assert.deepEqual(op, []);
      for (const id of old) {
        const snapshot = join(f.snapshots, id);
        assert.deepEqual(await contents(snapshot), ['export', 'manifest.json']);
        const manifest = JSON.parse(await readFile(join(snapshot, 'manifest.json'), 'utf8'));
        for (const file of manifest.files) {
          const bytes = await readFile(join(snapshot, 'export', file.path));
          assert.equal(bytes.length, file.bytes);
          assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256);
        }
      }
    } else {
      assert.equal(op.length, phase === 'before-rename' ? 1 : 0);
      await previous();
    }
  });
}

test('simultaneous process starts produce one exclusive creator', timed, async (t) => {
  const f = await fixture(t);
  const contenders = Array.from({ length: 5 }, () => startWorker(f, 'before-rename'));
  await Promise.all(contenders.map((worker) => worker.message('ready')));
  for (const contender of contenders) contender.go();
  const arrivals = await Promise.all(contenders.map((worker) => worker.message(['paused', 'result'])));
  const winners = arrivals.filter((message) => message.kind === 'paused');
  assert.equal(winners.length, 1);
  for (const { result } of arrivals.filter((message) => message.kind === 'result')) {
    assert.equal(result.issues[0].code, 'STORE_LOCKED');
  }
  assert.equal((await contents(f.staging)).length, 1);
  assert.deepEqual(await contents(f.snapshots), []);
  const winner = contenders[arrivals.indexOf(winners[0])];
  winner.go();
  const { result } = await winner.message('result');
  assert.equal(result.status, okay);
  assert.deepEqual(await contents(f.snapshots), [result.snapshotId]);
  assert.equal(await exists(f.lock), false);
});

test('a failed file read closes the streaming descriptor and preserves earlier data', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const original = fsPromises.open;
  let closed = 0;
  t.mock.method(fsPromises, 'open', async (path, ...options) => {
    const handle = await original(path, ...options);
    if (path !== join(f.exportRoot, payload)) return handle;
    const close = handle.close.bind(handle);
    handle.read = async () => { throw fault('EIO'); };
    handle.close = async () => { await close(); closed++; };
    return handle;
  });
  syncBuiltinESMExports();
  try {
    const result = await publishSnapshot(f.request);
    assert.equal(result.status, 'not-published');
    assert.equal(result.issues[0].code, 'IO_FAILED');
    assert.equal(closed, 1);
  } finally {
    fsPromises.open = original;
    syncBuiltinESMExports();
  }
  await previous();
  assert.deepEqual(await contents(f.staging), []);
  assert.equal(await exists(f.lock), false);
  assert.equal((await publishSnapshot(f.request)).status, okay);
});

test('failed staging mkdir and failed manifest writes clean only exclusively created entries', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const mkdirNative = fsPromises.mkdir;
  const openNative = fsPromises.open;
  const monkeyMkdir = t.mock.method(fsPromises, 'mkdir', async (path, ...options) => {
    if (dirname(path) === f.staging) throw fault('EACCES');
    return mkdirNative(path, ...options);
  });
  syncBuiltinESMExports();
  try {
    const result = await publishSnapshot(f.request);
    assert.deepEqual(result, { status: 'not-published', issues: [{ step: 'stage', code: 'IO_FAILED' }] });
  } finally {
    monkeyMkdir.mock.restore();
    syncBuiltinESMExports();
  }
  const monkeyOpen = t.mock.method(fsPromises, 'open', async (path, flags, ...options) => {
    const handle = await openNative(path, flags, ...options);
    if (path.endsWith('manifest.json') && flags === 'wx') {
      const writeFileNative = handle.writeFile.bind(handle);
      handle.writeFile = async () => { await writeFileNative('{'); throw fault('ENOSPC'); };
    }
    return handle;
  });
  syncBuiltinESMExports();
  try {
    const result = await publishSnapshot(f.request);
    assert.deepEqual(result, { status: 'not-published', issues: [{ step: 'manifest', code: 'IO_FAILED' }] });
  } finally {
    monkeyOpen.mock.restore();
    syncBuiltinESMExports();
  }
  await previous();
  assert.deepEqual(await contents(f.staging), []);
  assert.equal(await exists(f.lock), false);
  assert.equal((await publishSnapshot(f.request)).status, okay);
});

test('a staging operation ID collision preserves the existing stage and permits a different retry', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  let existing;
  const result = await publishSnapshot(f.request, async (step) => {
    if (step !== 'stage') return;
    const token = (await readFile(join(f.lock, 'owner'), 'utf8')).trim();
    existing = join(f.staging, token);
    await mkdir(existing);
    await writeFile(join(existing, 'unowned'), 'data');
  });
  assert.equal(result.status, 'inspection-required');
  assert.equal(result.publication, 'not-published');
  assert.equal(result.issues.at(-1).code, 'UNSAFE_FILESYSTEM_ENTRY');
  assert.equal(await readFile(join(existing, 'unowned'), 'utf8'), 'data');
  assert.equal(await exists(f.lock), false);
  await previous();
  assert.equal((await publishSnapshot(f.request)).status, okay);
  assert.equal(await readFile(join(existing, 'unowned'), 'utf8'), 'data');
});

test('cancellation after rename still confirms the committed generation', timed, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const controller = new AbortController();
  const result = await publishSnapshot({ ...f.request, signal: controller.signal }, (step) => {
    if (step === 'after-rename') controller.abort();
  });
  assert.equal(result.status, okay);
  assert.equal(await exists(f.lock), false);
  assert.deepEqual(await contents(f.staging), []);
  await previous([result.snapshotId]);
});

test('directory handle sync errors are observed before and after the actual rename', {
  ...timed, skip: process.platform === 'win32',
}, async (t) => {
  const f = await fixture(t);
  const previous = await baseline(f);
  const publishedIds = [];
  const openNative = fsPromises.open;
  for (const [code, failOn, phase] of [
    ['EPERM', 1, 'pre-directory-sync'], ['EPERM', 2, 'post-directory-sync'],
    ['EACCES', 1, 'pre-directory-sync'], ['EACCES', 2, 'post-directory-sync'],
    ['EIO', 1, 'pre-directory-sync'], ['EIO', 2, 'post-directory-sync'],
  ]) {
    let attempts = 0;
    const patched = t.mock.method(fsPromises, 'open', async (path, ...args) => {
      const handle = await openNative(path, ...args);
      if (path === f.snapshots && ++attempts === failOn) {
        handle.sync = async () => { throw fault(code); };
      }
      return handle;
    });
    syncBuiltinESMExports();
    let result;
    try {
      result = await publishSnapshot(f.request);
    } finally {
      patched.mock.restore();
      syncBuiltinESMExports();
    }
    assert.equal(attempts, failOn);
    assert.deepEqual(result.issues, [{ step: phase, code: 'IO_FAILED' }], code);
    assert.equal(result.status, failOn === 1 ? 'not-published' : 'published-durability-incomplete');
    assert.equal(await exists(f.lock), false);
    assert.deepEqual(await contents(f.staging), []);
    if (result.snapshotId) publishedIds.push(result.snapshotId);
    await previous(publishedIds);
  }
});
