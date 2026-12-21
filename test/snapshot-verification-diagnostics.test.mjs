import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { formatDiagnostic } from '../dist/cli/run.js';
import { GuardianError } from '../dist/domain/errors.js';
import { openPrivateDirectory } from '../dist/filesystem/rooted-directory.js';
import { acquireStoreLock, StoreLocked } from '../dist/store/lock.js';
import * as snapshotStore from '../dist/store/snapshot-store.js';

const { publishSnapshot, verifyPublishedSnapshot } = snapshotStore;
const absentId = '20260101T000000Z-0000000000000000';
const envelope = 'firebase-export-metadata.json';
const binary = 'firestore_export/firestore_export.overall_export_metadata';
const data = 'firestore_export/data';
const privateToken = 'private-token-sentinel';

async function fixture(t) {
  const root = await fs.mkdtemp(join(process.cwd(), '.g2-c-r2-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const storeRoot = join(root, 'store');
  const exportRoot = join(root, 'source');
  await fs.mkdir(storeRoot, { mode: 0o700 });
  await fs.mkdir(exportRoot, { mode: 0o700 });
  await fs.mkdir(dirname(join(exportRoot, binary)));
  await fs.copyFile(new URL('./fixtures/' + envelope, import.meta.url), join(exportRoot, envelope));
  await fs.writeFile(join(exportRoot, binary), Buffer.from([0, 1, 255, 0]));
  await fs.writeFile(join(exportRoot, data), 'synthetic data');
  const request = {
    storeRoot, exportRoot, projectId: 'demo-guardian',
    sourceProducer: { javaVersion: '25.0.5.1+2', firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0' },
  };
  const published = await publishSnapshot(request);
  assert.equal(published.status, process.platform === 'win32' ? 'published-durability-incomplete' : 'published');
  const id = published.snapshotId;
  const snapshots = join(storeRoot, 'snapshots');
  const generation = join(snapshots, id);
  const lock = join(storeRoot, '.lock');
  return { root, request, storeRoot, id, snapshots, generation, lock };
}

function fault(code, path) {
  return Object.assign(new Error(path + ' ' + privateToken), { code, path });
}

async function intercept(t, method, interceptCall, run) {
  const native = fs[method];
  const patched = t.mock.method(fs, method, (...args) => interceptCall(native, ...args));
  syncBuiltinESMExports();
  try {
    return await run();
  } finally {
    patched.mock.restore();
    syncBuiltinESMExports();
  }
}

function diagnostic(code, exitCode, inspect = () => {}) {
  return (error) => {
    assert.ok(error instanceof GuardianError);
    assert.equal(error.code, code);
    assert.equal(error.exitCode, exitCode);
    assert.equal(error.message, new GuardianError(code).message);
    inspect(error);
    return true;
  };
}

test('R1-F01: an absent ID under a verified namespace yields SNAPSHOT_MISSING', async (t) => {
  const f = await fixture(t);
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, absentId), diagnostic('SNAPSHOT_MISSING', 3));
  await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
});

test('R1-F01: a new store with no published namespace has no generations', async (t) => {
  const f = await fixture(t);
  const newStore = join(f.root, 'new-store');
  await fs.mkdir(newStore, { mode: 0o700 });
  await assert.rejects(verifyPublishedSnapshot(newStore, absentId), diagnostic('SNAPSHOT_MISSING', 3));
  assert.deepEqual(await fs.readdir(newStore), []);
});

test('R1-F01: an absent store root yields IO_FAILED', async (t) => {
  const f = await fixture(t);
  await assert.rejects(verifyPublishedSnapshot(join(f.root, 'no-store'), absentId), diagnostic('IO_FAILED', 6));
});

test('R1-F01: an existing generation without a manifest yields MANIFEST_INVALID', async (t) => {
  const f = await fixture(t);
  await fs.unlink(join(f.generation, 'manifest.json'));
  assert.deepEqual(await fs.readdir(f.generation), ['export']);
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic('MANIFEST_INVALID', 3));
});

test('R1-T09: missing export in an existing generation yields INVENTORY_MISMATCH', async (t) => {
  const f = await fixture(t);
  await fs.rm(join(f.generation, 'export'), { recursive: true });
  assert.deepEqual(await fs.readdir(f.generation), ['manifest.json']);
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic('INVENTORY_MISMATCH', 3));
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, absentId), diagnostic('SNAPSHOT_MISSING', 3));
});

for (const [path, code] of [
  [data, 'INVENTORY_MISMATCH'],
  [envelope, 'FIREBASE_METADATA_MISSING'],
  [binary, 'FIREBASE_BINARY_METADATA_MISSING'],
]) {
  test('R1-F01: removed export file yields ' + code, async (t) => {
    const f = await fixture(t);
    await fs.unlink(join(f.generation, 'export', path));
    await assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic(code, 3));
  });
}

test('R1-F01: a non-directory export entry yields UNSAFE_FILESYSTEM_ENTRY', async (t) => {
  const f = await fixture(t);
  const exported = join(f.generation, 'export');
  await fs.rename(exported, join(f.root, 'original-export'));
  await fs.writeFile(exported, 'synthetic replacement');
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic('UNSAFE_FILESYSTEM_ENTRY', 2));
});

test('R1-F01: a generation that disappears after observation is unsafe', async (t) => {
  const f = await fixture(t);
  const moved = join(f.root, 'moved-generation');
  await intercept(t, 'realpath', async (native, path, ...args) => {
    if (path === f.generation) await fs.rename(path, moved);
    return native(path, ...args);
  }, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic('UNSAFE_FILESYSTEM_ENTRY', 2)));
  assert.equal((await fs.lstat(moved)).isDirectory(), true);
  await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
});

test('R1-F01: an absent child under a replaced namespace is unsafe', async (t) => {
  const f = await fixture(t);
  const requested = join(f.snapshots, absentId);
  const moved = join(f.root, 'moved-snapshots');
  await intercept(t, 'lstat', async (native, path, ...args) => {
    if (path === requested) {
      await fs.rename(f.snapshots, moved);
      await fs.mkdir(f.snapshots);
    }
    return native(path, ...args);
  }, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, absentId), diagnostic('UNSAFE_FILESYSTEM_ENTRY', 2)));
  assert.deepEqual(await fs.readdir(moved), [f.id]);
  await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
});

test('R1-F01: manifest disappearance after reading the layout is unsafe', async (t) => {
  const f = await fixture(t);
  const manifest = join(f.generation, 'manifest.json');
  await intercept(t, 'open', async (native, path, ...args) => {
    if (path === manifest) await fs.unlink(manifest);
    return native(path, ...args);
  }, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic('UNSAFE_FILESYSTEM_ENTRY', 2)));
  await assert.rejects(fs.lstat(manifest), { code: 'ENOENT' });
});

test('R1-F01: envelope disappearance after scanning the export is unsafe', async (t) => {
  const f = await fixture(t);
  const exportedEnvelope = join(f.generation, 'export', envelope);
  await intercept(t, 'open', async (native, path, ...args) => {
    if (path === exportedEnvelope) await fs.unlink(exportedEnvelope);
    return native(path, ...args);
  }, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic('UNSAFE_FILESYSTEM_ENTRY', 2)));
  await assert.rejects(fs.lstat(exportedEnvelope), { code: 'ENOENT' });
});

test('R1-F01: inventoried file disappearance during hashing is unsafe', async (t) => {
  const f = await fixture(t);
  const exportedData = join(f.generation, 'export', data);
  await intercept(t, 'lstat', async (native, path, options) => {
    if (path === exportedData && options === undefined) await fs.unlink(exportedData);
    return native(path, options);
  }, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic('UNSAFE_FILESYSTEM_ENTRY', 2)));
  await assert.rejects(fs.lstat(exportedData), { code: 'ENOENT' });
});

for (const code of ['EACCES', 'EIO']) {
  test('R1-F01: lookup ' + code + ' yields a sanitized IO_FAILED', async (t) => {
    const f = await fixture(t);
    await intercept(t, 'lstat', (native, path, ...args) => {
      if (path === f.generation) throw fault(code, path);
      return native(path, ...args);
    }, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), diagnostic('IO_FAILED', 6, (error) => {
      assert.equal(error.cause, undefined);
      assert.equal(error.path, undefined);
    })));
    await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
  });
}

test('R1-F02: successful verification and release return the original manifest', async (t) => {
  const f = await fixture(t);
  const expected = JSON.parse(await fs.readFile(join(f.generation, 'manifest.json'), 'utf8'));
  assert.deepEqual(await verifyPublishedSnapshot(f.storeRoot, f.id), expected);
  await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
});

function failLockRemoval(t, f, run) {
  return intercept(t, 'rmdir', (native, path, ...args) => {
    if (path === f.lock) throw fault('EIO', path);
    return native(path, ...args);
  }, run);
}

test('R1-F02: successful verification still reports a failed release', async (t) => {
  const f = await fixture(t);
  await failLockRemoval(t, f, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id),
    diagnostic('STORE_LOCKED', 4, (error) => {
      assert.ok(error instanceof StoreLocked);
      assert.equal(error.state, 'unconfirmed');
      assert.equal(error.verification, undefined);
    })));
  assert.deepEqual(await fs.readdir(f.lock), []);
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id), { code: 'STORE_LOCKED', state: 'unconfirmed' });
});

test('R1-T10: verification and release failures retain both codes and lock uncertainty', async (t) => {
  const f = await fixture(t);
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, absentId), diagnostic('SNAPSHOT_MISSING', 3));
  await failLockRemoval(t, f, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, absentId),
    diagnostic('STORE_LOCKED', 4, (error) => {
      assert.ok(error instanceof StoreLocked);
      assert.equal(error.state, 'unconfirmed');
      assert.deepEqual(error.verification, { code: 'SNAPSHOT_MISSING', exitCode: 3 });
      assert.ok(error instanceof snapshotStore.SnapshotVerificationReleaseError);
      const serialized = JSON.stringify(error);
      for (const secret of [f.root, privateToken, 'EIO', 'stack']) {
        assert.equal(serialized.includes(secret), false);
      }
      assert.equal(error.cause, undefined);
      assert.equal(error.path, undefined);
      assert.equal(error.stack, undefined);
      assert.equal(formatDiagnostic(error), 'STORE_LOCKED: The snapshot store is locked.\n');
    })));
  assert.deepEqual(await fs.readdir(f.lock), []);
  await assert.rejects(verifyPublishedSnapshot(f.storeRoot, absentId), { code: 'STORE_LOCKED', state: 'unconfirmed' });
});

test('R1-F02: a primary I/O error retains its own exit code in a compound failure', async (t) => {
  const f = await fixture(t);
  await intercept(t, 'lstat', (native, path, ...args) => {
    if (path === f.generation) throw fault('EACCES', path);
    return native(path, ...args);
  }, () => failLockRemoval(t, f, () => assert.rejects(verifyPublishedSnapshot(f.storeRoot, f.id),
    diagnostic('STORE_LOCKED', 4, (error) => {
      assert.equal(error.state, 'unconfirmed');
      assert.deepEqual(error.verification, { code: 'IO_FAILED', exitCode: 6 });
    }))));
  assert.deepEqual(await fs.readdir(f.lock), []);
});

test('R1-F02: a stale lease cannot release a replacement lock', async (t) => {
  const f = await fixture(t);
  const directory = await openPrivateDirectory(f.storeRoot);
  const stale = await acquireStoreLock(directory);
  const moved = join(f.root, 'prior-lock');
  await fs.rename(f.lock, moved);
  const replacement = await acquireStoreLock(directory);
  const owner = await fs.readFile(join(f.lock, 'owner'));
  await assert.rejects(stale.release(), { code: 'STORE_LOCKED', state: 'unconfirmed' });
  assert.deepEqual(await fs.readFile(join(f.lock, 'owner')), owner);
  await replacement.assertOwned();
  await replacement.release();
  assert.deepEqual(await fs.readdir(moved), ['owner']);
});

test('R1-F02: retrying a failed release leaves the ambiguous lock in place', async (t) => {
  const f = await fixture(t);
  const lease = await acquireStoreLock(await openPrivateDirectory(f.storeRoot));
  await failLockRemoval(t, f, () => assert.rejects(lease.release(), { code: 'STORE_LOCKED', state: 'unconfirmed' }));
  assert.deepEqual(await fs.readdir(f.lock), []);
  await assert.rejects(lease.release(), { code: 'STORE_LOCKED', state: 'unconfirmed' });
  assert.deepEqual(await fs.readdir(f.lock), []);
});

test('publication retains its primary issue and the rmdir release issue', async (t) => {
  const f = await fixture(t);
  const manifest = await fs.readFile(join(f.generation, 'manifest.json'));
  const result = await failLockRemoval(t, f, () => publishSnapshot(f.request, (step) => {
    if (step === 'source') throw fault('EIO', f.request.exportRoot);
  }));
  assert.equal(result.status, 'inspection-required');
  assert.equal(result.publication, 'not-published');
  assert.equal(result.durability, 'unknown');
  assert.deepEqual(result.issues, [
    { step: 'source', code: 'IO_FAILED' },
    { step: 'release', code: 'STORE_LOCKED', detail: 'lock-unconfirmed' },
  ]);
  assert.deepEqual(await fs.readdir(f.lock), []);
  assert.deepEqual(await fs.readdir(f.snapshots), [f.id]);
  assert.deepEqual(await fs.readFile(join(f.generation, 'manifest.json')), manifest);
});
