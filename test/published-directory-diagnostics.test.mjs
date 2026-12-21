import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { formatDiagnostic } from '../dist/cli/run.js';
import { GuardianError } from '../dist/domain/errors.js';
import * as snapshotStore from '../dist/store/snapshot-store.js';

const { publishSnapshot, verifyPublishedSnapshot } = snapshotStore;
const firestore = 'firestore_export';
const envelope = 'firebase-export-metadata.json';
const binary = firestore + '/firestore_export.overall_export_metadata';
const data = firestore + '/leaf/data';
const publishedStatus = process.platform === 'win32' ? 'published-durability-incomplete' : 'published';

async function fixture(t, withData = false) {
  const root = await fs.mkdtemp(join(process.cwd(), '.g2-c-r4-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const storeRoot = join(root, 'store');
  const exportRoot = join(root, 'source');
  await fs.mkdir(storeRoot, { mode: 0o700 });
  await fs.mkdir(exportRoot, { mode: 0o700 });
  await fs.mkdir(join(exportRoot, firestore));
  await fs.copyFile(new URL('./fixtures/' + envelope, import.meta.url), join(exportRoot, envelope));
  await fs.writeFile(join(exportRoot, binary), Buffer.from([0, 1, 255, 0]));
  if (withData) {
    await fs.mkdir(join(exportRoot, firestore, 'leaf'));
    await fs.writeFile(join(exportRoot, data), 'synthetic data');
  }
  const request = {
    storeRoot, exportRoot, projectId: 'demo-guardian',
    sourceProducer: { javaVersion: '25.0.5.1+2', firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0' },
  };
  return { root, request, lock: join(storeRoot, '.lock'), snapshots: join(storeRoot, 'snapshots') };
}

async function publishedFixture(t, withData, sibling) {
  const f = await fixture(t, withData);
  if (sibling) await fs.writeFile(join(f.request.exportRoot, sibling), 'recorded sibling');
  const result = await publishSnapshot(f.request);
  assert.equal(result.status, publishedStatus);
  const generation = join(f.snapshots, result.snapshotId);
  const verify = () => verifyPublishedSnapshot(f.request.storeRoot, result.snapshotId);
  const at = (path) => join(generation, 'export', path);
  return { ...f, generation, verify, at };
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

function fault(code, path) {
  return Object.assign(new Error('private diagnostic sentinel ' + path), { code, path });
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

test('R3-D10: removing the only inventoried file from a leaf is an inventory mismatch', async (t) => {
  const f = await publishedFixture(t, true);
  await fs.unlink(f.at(data));
  assert.deepEqual(await fs.readdir(f.at(firestore + '/leaf')), []);
  await expectDiagnostic(t, f.verify, 'INVENTORY_MISMATCH', 3);
});

test('R3-D11: removing the mandatory binary from a now empty Firestore directory reports the binary', async (t) => {
  const f = await publishedFixture(t, false);
  await fs.unlink(f.at(binary));
  assert.deepEqual(await fs.readdir(f.at(firestore)), []);
  await expectDiagnostic(t, f.verify, 'FIREBASE_BINARY_METADATA_MISSING', 3);
});

test('R3-D10 control: removing an inventoried file with a sibling remaining', async (t) => {
  const f = await publishedFixture(t, true, firestore + '/leaf/sibling');
  await fs.unlink(f.at(data));
  assert.deepEqual(await fs.readdir(f.at(firestore + '/leaf')), ['sibling']);
  await expectDiagnostic(t, f.verify, 'INVENTORY_MISMATCH', 3);
});

test('R3-D11 control: removing the binary with a sibling remaining', async (t) => {
  const f = await publishedFixture(t, false, firestore + '/sibling');
  await fs.unlink(f.at(binary));
  assert.deepEqual(await fs.readdir(f.at(firestore)), ['sibling']);
  await expectDiagnostic(t, f.verify, 'FIREBASE_BINARY_METADATA_MISSING', 3);
});

test('R3-F01: a legitimate source publishes and verifies the exact inventory', async (t) => {
  const f = await publishedFixture(t, true);
  const manifest = await f.verify();
  assert.deepEqual(manifest.files.map(({ path }) => path), [envelope, binary, data]);
  assert.deepEqual(manifest, JSON.parse(await fs.readFile(join(f.generation, 'manifest.json'), 'utf8')));
  await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
});

for (const directory of [firestore + '/empty', 'extra']) {
  test('R3-F01: publication rejects an empty source directory at ' + directory, async (t) => {
    const f = await fixture(t);
    await fs.mkdir(join(f.request.exportRoot, directory));
    const result = await publishSnapshot(f.request);
    t.diagnostic('expected FIREBASE_METADATA_INVALID (canonical exit 3); observed ' + result.issues?.[0]?.code);
    assert.deepEqual(result, { status: 'not-published', issues: [{ step: 'source', code: 'FIREBASE_METADATA_INVALID' }] });
    await assert.rejects(fs.lstat(f.snapshots), { code: 'ENOENT' });
    await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
  });
}

test('R3-F01: staging rejects an inventoried directory that becomes empty before validation', async (t) => {
  const f = await fixture(t, true);
  const staging = join(f.request.storeRoot, 'staging');
  const result = await publishSnapshot(f.request, async (step) => {
    if (step !== 'verify') return;
    const [operation] = await fs.readdir(staging);
    await fs.unlink(join(staging, operation, 'export', data));
  });
  t.diagnostic('expected FIREBASE_METADATA_INVALID (canonical exit 3); observed ' + result.issues?.[0]?.code);
  assert.deepEqual(result, { status: 'not-published', issues: [{ step: 'verify', code: 'FIREBASE_METADATA_INVALID' }] });
  assert.deepEqual(await fs.readdir(f.snapshots), []);
  assert.deepEqual(await fs.readdir(staging), []);
  await assert.rejects(fs.lstat(f.lock), { code: 'ENOENT' });
});

for (const directory of ['extra', firestore + '/empty', firestore + '/leaf/empty']) {
  test('R3-F01: verification rejects an empty extra directory at ' + directory, async (t) => {
    const f = await publishedFixture(t, true);
    await fs.mkdir(f.at(directory));
    await expectDiagnostic(t, f.verify, 'FIREBASE_METADATA_INVALID', 3);
    assert.deepEqual(await fs.readdir(f.at(directory)), []);
  });
}

test('R3-F01: a malformed manifest takes precedence over losses in its export', async (t) => {
  const f = await publishedFixture(t, false);
  await fs.unlink(f.at(binary));
  await fs.writeFile(join(f.generation, 'manifest.json'), '{');
  await expectDiagnostic(t, f.verify, 'MANIFEST_INVALID', 3);
});

test('R3-F01: envelope absence takes precedence when the binary is also missing', async (t) => {
  const f = await publishedFixture(t, false);
  await fs.unlink(f.at(envelope));
  await fs.unlink(f.at(binary));
  await expectDiagnostic(t, f.verify, 'FIREBASE_METADATA_MISSING', 3);
});

for (const [name, path] of [['file', firestore + '/unexpected'], ['nonempty directory', firestore + '/extra/file']]) {
  test('R3-F01: verification rejects an unexpected ' + name, async (t) => {
    const f = await publishedFixture(t, false);
    if (name === 'nonempty directory') await fs.mkdir(f.at(firestore + '/extra'));
    await fs.writeFile(f.at(path), 'unrecorded');
    await expectDiagnostic(t, f.verify, 'INVENTORY_MISMATCH', 3);
  });
}

const linux = { skip: process.platform !== 'linux' };

for (const type of ['file', 'dir']) {
  test('R3-F01: verification rejects a ' + type + ' symlink in an inventoried leaf', linux, async (t) => {
    const f = await publishedFixture(t, true);
    const relative = type === 'file' ? data : firestore + '/leaf';
    const path = f.at(relative);
    await fs.rename(path, join(f.root, 'original-entry'));
    await fs.symlink(join(f.request.exportRoot, relative), path, type);
    await expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2);
    assert.equal((await fs.lstat(path)).isSymbolicLink(), true);
  });
}

test('R3-F01: verification rejects a hardlink in an inventoried leaf', linux, async (t) => {
  const f = await publishedFixture(t, true);
  await fs.unlink(f.at(data));
  await fs.link(join(f.request.exportRoot, data), f.at(data));
  await expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2);
  assert.equal((await fs.lstat(f.at(data))).nlink, 2);
});

test('R3-F01: verification rejects a FIFO in an inventoried leaf', linux, async (t) => {
  const f = await publishedFixture(t, true);
  await fs.unlink(f.at(data));
  assert.equal(spawnSync('mkfifo', [f.at(data)]).status, 0);
  await expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2);
  assert.equal((await fs.lstat(f.at(data))).isFIFO(), true);
});

test('R3-F01: verification rejects case conflicts between an inventoried leaf and an empty alias', linux, async (t) => {
  const f = await publishedFixture(t, true);
  await fs.mkdir(f.at(firestore + '/LEAF'));
  await expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2);
});

test('R3-F01: verification rejects a reserved name even on an empty directory', linux, async (t) => {
  const f = await publishedFixture(t, true);
  await fs.mkdir(f.at(firestore + '/CON'));
  await expectDiagnostic(t, f.verify, 'UNSAFE_PATH', 2);
});

test('R3-F01: a data file that disappears during the scan is unsafe', async (t) => {
  const f = await publishedFixture(t, true);
  await intercept(t, 'lstat', async (native, path, options) => {
    if (path === f.at(data)) await fs.unlink(path);
    return native(path, options);
  }, () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2));
  await assert.rejects(fs.lstat(f.at(data)), { code: 'ENOENT' });
});

test('R3-F01: replacing a leaf during the scan with an empty directory is unsafe', async (t) => {
  const f = await publishedFixture(t, true);
  const leaf = f.at(firestore + '/leaf');
  const moved = join(f.root, 'original-leaf');
  let replaced = false;
  await intercept(t, 'lstat', async (native, path, options) => {
    const stats = await native(path, options);
    if (path === leaf && !replaced) {
      await fs.rename(path, moved);
      await fs.mkdir(path);
      replaced = true;
    }
    return stats;
  }, () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2));
  assert.deepEqual(await fs.readdir(leaf), []);
  assert.deepEqual(await fs.readdir(moved), ['data']);
});

test('R3-F01: the binary disappearing during metadata validation is unsafe', async (t) => {
  const f = await publishedFixture(t, false);
  await intercept(t, 'lstat', async (native, path, options) => {
    if (path === f.at(binary) && options === undefined) await fs.unlink(path);
    return native(path, options);
  }, () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2));
  assert.deepEqual(await fs.readdir(f.at(firestore)), []);
});

test('R3-F01: substituting the envelope during its rooted read is unsafe', async (t) => {
  const f = await publishedFixture(t, true);
  await intercept(t, 'open', async (native, path, ...args) => {
    if (path === f.at(envelope)) {
      await fs.rename(path, join(f.root, 'original-envelope'));
      await fs.copyFile(join(f.request.exportRoot, envelope), path);
    }
    return native(path, ...args);
  }, () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2));
});

test('R3-F01: a data file that disappears at hashing time is unsafe', async (t) => {
  const f = await publishedFixture(t, true);
  await intercept(t, 'lstat', async (native, path, options) => {
    if (path === f.at(data) && options === undefined) await fs.unlink(path);
    return native(path, options);
  }, () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2));
  assert.deepEqual(await fs.readdir(f.at(firestore + '/leaf')), []);
});

async function replaceManifest(f) {
  const path = join(f.generation, 'manifest.json');
  const moved = join(f.root, 'original-manifest');
  await fs.rename(path, moved);
  await fs.copyFile(moved, path);
}

test('R3-F01: a replaced manifest prevents reporting a missing binary during validation', async (t) => {
  const f = await publishedFixture(t, false, firestore + '/sibling');
  await fs.unlink(f.at(binary));
  await intercept(t, 'lstat', async (native, path, options) => {
    if (path === f.at(binary) && options === undefined) await replaceManifest(f);
    return native(path, options);
  }, () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2));
  assert.ok((await fs.lstat(join(f.root, 'original-manifest'))).isFile());
});

test('R3-F01: a replaced manifest prevents reporting a missing ordinary file after hashing', async (t) => {
  const f = await publishedFixture(t, true, firestore + '/leaf/sibling');
  await fs.unlink(f.at(data));
  let envelopeOpens = 0;
  await intercept(t, 'open', async (native, path, ...args) => {
    if (path === f.at(envelope) && ++envelopeOpens === 2) await replaceManifest(f);
    return native(path, ...args);
  }, () => expectDiagnostic(t, f.verify, 'UNSAFE_FILESYSTEM_ENTRY', 2));
  assert.ok((await fs.lstat(join(f.root, 'original-manifest'))).isFile());
});

for (const code of ['EACCES', 'EIO']) {
  test('R3-F01: a synthetic scan ' + code + ' reports sanitized IO_FAILED', async (t) => {
    const f = await publishedFixture(t, false);
    await intercept(t, 'lstat', (native, path, options) => {
      if (path === f.at(binary)) throw fault(code, path);
      return native(path, options);
    }, () => expectDiagnostic(t, f.verify, 'IO_FAILED', 6, (error) => {
      assert.equal(error.path, undefined);
      assert.equal(error.cause, undefined);
    }));
  });
}

test('R3-F01: a lock release failure preserves the missing binary as the primary diagnostic', async (t) => {
  const f = await publishedFixture(t, false);
  await fs.unlink(f.at(binary));
  await intercept(t, 'rmdir', (native, path, ...args) => {
    if (path === f.lock) throw fault('EIO', path);
    return native(path, ...args);
  }, () => expectDiagnostic(t, f.verify, 'STORE_LOCKED', 4, (error) => {
    assert.ok(error instanceof snapshotStore.SnapshotVerificationReleaseError);
    assert.equal(error.state, 'unconfirmed');
    t.diagnostic(`expected primary FIREBASE_BINARY_METADATA_MISSING/3; observed ${error.verification.code}/${error.verification.exitCode}`);
    assert.deepEqual(error.verification, { code: 'FIREBASE_BINARY_METADATA_MISSING', exitCode: 3 });
    assert.equal(error.stack, undefined);
    assert.equal(error.cause, undefined);
    assert.equal(JSON.stringify(error).includes(f.root), false);
  }));
  assert.deepEqual(await fs.readdir(f.lock), []);
  await assert.rejects(f.verify, { code: 'STORE_LOCKED', state: 'unconfirmed' });
});
