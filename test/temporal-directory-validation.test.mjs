import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { formatDiagnostic } from '../dist/cli/run.js';
import { GuardianError } from '../dist/domain/errors.js';
import { publishSnapshot, SnapshotVerificationReleaseError, verifyPublishedSnapshot } from '../dist/store/snapshot-store.js';

const firestore = 'firestore_export';
const envelope = 'firebase-export-metadata.json';
const binary = firestore + '/firestore_export.overall_export_metadata';
const data = firestore + '/leaf/data';
const past = new Date('2001-01-01T00:00:00Z');
const linux = { skip: process.platform !== 'linux' };

async function fixture(t, file) {
  const root = await fs.mkdtemp(join(process.cwd(), '.g2-c-r6-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const storeRoot = join(root, 'store');
  const exportRoot = join(root, 'source');
  await fs.mkdir(storeRoot, { mode: 0o700 });
  await fs.mkdir(exportRoot, { mode: 0o700 });
  await fs.mkdir(join(exportRoot, firestore));
  await fs.copyFile(new URL('./fixtures/' + envelope, import.meta.url), join(exportRoot, envelope));
  await fs.writeFile(join(exportRoot, binary), Buffer.from([0, 1, 255, 0]));
  if (file) {
    await fs.mkdir(dirname(join(exportRoot, file)), { recursive: true });
    await fs.writeFile(join(exportRoot, file), 'synthetic data');
  }
  const result = await publishSnapshot({
    storeRoot, exportRoot, projectId: 'demo-guardian',
    sourceProducer: { javaVersion: '25.0.5.1+2', firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0' },
  });
  assert.equal(result.status, process.platform === 'win32' ? 'published-durability-incomplete' : 'published');
  const generation = join(storeRoot, 'snapshots', result.snapshotId);
  const at = (path) => join(generation, 'export', path);
  const verify = () => verifyPublishedSnapshot(storeRoot, result.snapshotId);
  return { root, generation, at, verify, lock: join(storeRoot, '.lock') };
}

async function expectDiagnostic(t, verify, code, exitCode, inspect = () => {}) {
  await assert.rejects(verify, (error) => {
    assert.ok(error instanceof GuardianError);
    t.diagnostic(`expected ${code}/${exitCode}; observed ${error.code}/${error.exitCode}`);
    assert.equal(error.code, code);
    assert.equal(error.exitCode, exitCode);
    assert.equal(formatDiagnostic(error), code + ': ' + new GuardianError(code).message + '\n');
    inspect(error);
    return true;
  });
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

// inspectDirectory has captured lstat by the time it calls realpath.
async function duringOpen(t, directory, mutate, run) {
  let reached = false;
  return intercept(t, 'realpath', async (native, path, ...args) => {
    const canonical = await native(path, ...args);
    if (path === directory && !reached) {
      reached = true;
      await mutate();
    }
    return canonical;
  }, async () => {
    try {
      return await run();
    } finally {
      assert.equal(reached, true, 'the opening observation reached the fixture hook');
    }
  });
}

async function expectUnsafeAtOpen(t, f, directory, mutate) {
  let enumerations = 0;
  await intercept(t, 'opendir', (native, path, ...args) => {
    if (path === directory) enumerations++;
    return native(path, ...args);
  }, () => duringOpen(t, directory, mutate,
    () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2)));
  assert.equal(enumerations, 0);
  await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
}

async function changeDirectoryContents(t, directory, mutate) {
  const before = await fs.lstat(directory, { bigint: true });
  await mutate();
  const after = await fs.lstat(directory, { bigint: true });
  assert.equal(after.dev, before.dev);
  assert.equal(after.ino, before.ino);
  assert.equal(after.birthtimeNs, before.birthtimeNs);
  const timeChanged = after.mtimeNs !== before.mtimeNs || after.ctimeNs !== before.ctimeNs;
  assert.equal(timeChanged, true);
  t.diagnostic(`directory identity stable; mtimeNs changed=${after.mtimeNs !== before.mtimeNs}; ctimeNs changed=${after.ctimeNs !== before.ctimeNs}`);
}

for (const [name, path, ordinaryFile] of [
  ['R5-P30: ordinary file disappears between open and enumeration', data, data],
  ['R5-P31: required binary disappears between open and enumeration', binary, undefined],
  ['R5-F01: an inventoried file disappears several levels below Firestore', firestore + '/one/two/three/data',
    firestore + '/one/two/three/data'],
  ['R5-F01: the envelope disappears after opening the export root', envelope, undefined],
]) {
  test(name, async (t) => {
    const f = await fixture(t, ordinaryFile);
    const target = f.at(path);
    const directory = dirname(target);
    await fs.utimes(directory, past, past);
    await expectUnsafeAtOpen(t, f, directory, () => changeDirectoryContents(t, directory, () => fs.unlink(target)));
    await assert.rejects(fs.lstat(target), { code: 'ENOENT' });
  });
}

test('R5-F01: an mtime change without a layout change is unsafe before enumeration', async (t) => {
  const f = await fixture(t, data);
  const leaf = dirname(f.at(data));
  await expectUnsafeAtOpen(t, f, leaf, () => changeDirectoryContents(t, leaf, () => fs.utimes(leaf, past, past)));
  assert.deepEqual(await fs.readdir(leaf), ['data']);
});

for (const field of ['ctimeNs', 'nlink', 'size']) {
  test('R5-F01: independent changed ' + field + ' in a synthetic observation is unsafe', async (t) => {
    const f = await fixture(t, data);
    const leaf = dirname(f.at(data));
    let changed = false;
    await intercept(t, 'lstat', async (native, path, options) => {
      const stats = await native(path, options);
      if (path === leaf && changed && options?.bigint) stats[field] += 1n;
      return stats;
    }, () => expectUnsafeAtOpen(t, f, leaf, () => { changed = true; }));
    assert.deepEqual(await fs.readdir(leaf), ['data']);
  });
}

test('R5-F01: a directory mode change keeping the same inode is unsafe', linux, async (t) => {
  const f = await fixture(t, data);
  const leaf = dirname(f.at(data));
  const before = await fs.lstat(leaf, { bigint: true });
  await expectUnsafeAtOpen(t, f, leaf, () => fs.chmod(leaf, 0o710));
  const after = await fs.lstat(leaf, { bigint: true });
  assert.equal(after.ino, before.ino);
  assert.notEqual(after.mode, before.mode);
});

test('R5-F01: a replaced directory is unsafe before enumeration', async (t) => {
  const f = await fixture(t, data);
  const leaf = dirname(f.at(data));
  const original = join(f.root, 'original-leaf');
  await expectUnsafeAtOpen(t, f, leaf, async () => {
    await fs.rename(leaf, original);
    await fs.mkdir(leaf);
  });
  assert.deepEqual(await fs.readdir(original), ['data']);
  assert.deepEqual(await fs.readdir(leaf), []);
});

test('R5-F01: a directory disappearing during traversal is unsafe', async (t) => {
  const f = await fixture(t, data);
  const leaf = dirname(f.at(data));
  const original = join(f.root, 'original-leaf');
  await expectUnsafeAtOpen(t, f, leaf, () => fs.rename(leaf, original));
  await assert.rejects(fs.lstat(leaf), { code: 'ENOENT' });
  assert.deepEqual(await fs.readdir(original), ['data']);
});

for (const entry of ['manifest.json', 'export']) {
  test('R5-F01: a published generation loses ' + entry + ' before layout enumeration', async (t) => {
    const f = await fixture(t);
    const path = join(f.generation, entry);
    await fs.utimes(f.generation, past, past);
    await expectUnsafeAtOpen(t, f, f.generation, () => changeDirectoryContents(t, f.generation,
      () => fs.rename(path, join(f.root, 'original-entry'))));
    await assert.rejects(fs.lstat(path), { code: 'ENOENT' });
  });
}

test('R5-F01: a file loss after the first recheck is caught at the end of enumeration', async (t) => {
  const f = await fixture(t, data);
  const leaf = dirname(f.at(data));
  await fs.utimes(leaf, past, past);
  let enumerated = false;
  await intercept(t, 'opendir', async (native, path, ...args) => {
    if (path === leaf) {
      await changeDirectoryContents(t, leaf, () => fs.unlink(f.at(data)));
      enumerated = true;
    }
    return native(path, ...args);
  }, () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2));
  assert.equal(enumerated, true);
  assert.deepEqual(await fs.readdir(leaf), []);
});

test('R5-F01: a release failure retains the primary temporal diagnostic', async (t) => {
  const f = await fixture(t, data);
  const leaf = dirname(f.at(data));
  await fs.utimes(leaf, past, past);
  await intercept(t, 'rmdir', (native, path, ...args) => {
    if (path === f.lock) throw Object.assign(new Error('private sentinel ' + path), { code: 'EIO' });
    return native(path, ...args);
  }, () => duringOpen(t, leaf, () => changeDirectoryContents(t, leaf, () => fs.unlink(f.at(data))),
    () => expectDiagnostic(t, f.verify, 'STORE_LOCKED', 4, (error) => {
      assert.ok(error instanceof SnapshotVerificationReleaseError);
      assert.equal(error.state, 'unconfirmed');
      t.diagnostic(`expected primary UNSAFE_FILESYSTEM_ENTRY/2; observed ${error.verification.code}/${error.verification.exitCode}`);
      assert.deepEqual(error.verification, { code: 'UNSAFE_FILESYSTEM_ENTRY', exitCode: 2 });
      assert.equal(error.stack, undefined);
      assert.equal(error.cause, undefined);
      assert.equal(JSON.stringify(error).includes(f.root), false);
    })));
  assert.deepEqual(await fs.readdir(f.lock), []);
  await assert.rejects(f.verify, { code: 'STORE_LOCKED', state: 'unconfirmed' });
});
