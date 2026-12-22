import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { FIREBASE_FORMAT } from '../dist/domain/firebase-format.js';
import { requireMatchingInventory, validateInventory } from '../dist/domain/inventory.js';
import { LIMITS } from '../dist/domain/limits.js';
import { parseManifest, validateManifest } from '../dist/domain/manifest.js';

const file = (path, data = 'synthetic fixture') => ({
  path,
  bytes: Buffer.byteLength(data),
  sha256: createHash('sha256').update(data).digest('hex'),
});
const files = [file(FIREBASE_FORMAT.envelopePath), file(FIREBASE_FORMAT.binaryMetadataPath)];
const manifest = {
  schemaVersion: 1,
  snapshotId: '20261221T140500Z-27d5ea2a16b64f8a',
  completedAt: '2026-12-21T14:05:01.123Z',
  projectId: 'demo-guardian',
  scope: 'firestore-default-native',
  producer: {
    guardianVersion: '0.1.0', nodeVersion: '24.22.3', javaVersion: '25.0.5.1+2',
    firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0',
  },
  files,
};

test('manifest version 1 validates and round-trips from UTF-8', () => {
  assert.deepEqual(parseManifest(Buffer.from(JSON.stringify(manifest))), manifest);
  const preview = { ...manifest, producer: { ...manifest.producer, guardianVersion: '0.1.0-preview.1' } };
  assert.equal(parseManifest(Buffer.from(JSON.stringify(preview))).producer.guardianVersion, '0.1.0-preview.1');
});

test('manifest rejects unsupported schema, scope and noncanonical fields', () => {
  for (const changes of [
    { schemaVersion: 2 }, { snapshotId: '../generation' }, { snapshotId: '20260231T140500Z-27d5ea2a16b64f8a' },
    { completedAt: '2026-02-29T14:05:01.123Z' }, { completedAt: '2026-12-21T14:05:01Z' },
    { completedAt: '2026-12-21T14:05:01.123+00:00' }, { projectId: 'cloud-project' },
    { scope: 'firestore-named' }, { extra: {} },
    { producer: { ...manifest.producer, nodeVersion: '22.22.0' } },
    { producer: { ...manifest.producer, guardianVersion: '0.1.0-preview.01' } },
    { producer: { ...manifest.producer, javaVersion: '21.2.3' } },
  ]) {
    assert.throws(() => validateManifest({ ...manifest, ...changes }), { code: 'MANIFEST_INVALID' });
  }
  assert.throws(() => validateManifest({
    ...manifest, producer: { ...manifest.producer, firestoreEmulatorVersion: '1.22.0' },
  }), { code: 'FIREBASE_VERSION_UNSUPPORTED' });
});

test('manifest requires both nonempty metadata entries and the exact qualified root layout', () => {
  for (const inventory of [
    [files[0]], [files[1]], [files[0], { ...files[1], bytes: 0 }],
    [{ ...files[0], bytes: LIMITS.firebaseMetadataBytes + 1 }, files[1]],
    [...files, file('third')],
  ]) {
    assert.throws(() => validateManifest({ ...manifest, files: inventory }), { code: 'MANIFEST_INVALID' });
  }
  assert.equal(validateManifest({
    ...manifest,
    files: [files[0], file('firestore_export/a/output-0'), files[1]],
  }).files.length, 3);
});

test('manifest bounds decoder input and handles JSON errors', () => {
  assert.throws(() => parseManifest(Buffer.from('{')), { code: 'MANIFEST_INVALID' });
  assert.throws(() => parseManifest(Buffer.from([0xff])), { code: 'MANIFEST_INVALID' });
  assert.throws(() => parseManifest(Buffer.from(JSON.stringify(manifest).replace('{', '{"schemaVersion":2,'))), {
    code: 'MANIFEST_INVALID',
  });
  const excessDepth = '['.repeat(LIMITS.jsonDepth + 1) + ']'.repeat(LIMITS.jsonDepth + 1);
  assert.throws(() => parseManifest(Buffer.from(excessDepth)), { code: 'INPUT_LIMIT_EXCEEDED' });
  assert.throws(() => parseManifest(Buffer.alloc(LIMITS.manifestBytes + 1)), { code: 'INPUT_LIMIT_EXCEEDED' });
});

test('inventory rejects invalid fields, digest, order and ambiguous paths', () => {
  for (const inventory of [
    [], [file('b'), file('a')], [file('a'), file('a')],
    [file('A/one'), file('a/two')], [file('A'), file('a/two')], [file('A/one'), file('a')],
    [file('a'), file('a/b')], [file('A'), file('a')],
    [{ ...file('a'), bytes: -1 }], [{ ...file('a'), bytes: 1.5 }],
    [{ ...file('a'), bytes: Number.MAX_SAFE_INTEGER + 1 }],
    [{ ...file('a'), sha256: 'A'.repeat(64) }], [{ ...file('a'), sha256: '0'.repeat(63) }],
    [{ ...file('a'), absolutePath: 'unused' }],
  ]) {
    assert.throws(() => validateInventory(inventory), { code: 'MANIFEST_INVALID' });
  }
  assert.throws(() => validateInventory([file('../a')]), { code: 'UNSAFE_PATH' });
});

test('inventory enforces aggregate size and file count', () => {
  assert.equal(validateInventory([{ ...file('a'), bytes: LIMITS.inventoryBytes }]).length, 1);
  assert.throws(() => validateInventory([{ ...file('a'), bytes: LIMITS.inventoryBytes }, file('b')]), {
    code: 'INPUT_LIMIT_EXCEEDED',
  });
  assert.throws(() => validateInventory(Array(LIMITS.inventoryFiles + 1).fill(file('a'))), {
    code: 'INPUT_LIMIT_EXCEEDED',
  });
});

test('exact inventory comparison catches missing, extra, wrong names, sizes and digests', () => {
  const expected = validateInventory(files);
  requireMatchingInventory(expected, validateInventory(structuredClone(files)));
  for (const observed of [
    [files[0]],
    [...files, file('third')],
    [files[0], { ...files[1], path: 'firestore_export/other' }],
    [files[0], { ...files[1], bytes: 0 }],
    [files[0], file(FIREBASE_FORMAT.binaryMetadataPath, 'synthetic tamper!')],
  ]) {
    assert.throws(() => requireMatchingInventory(expected, validateInventory(observed)), {
      code: 'INVENTORY_MISMATCH', exitCode: 3,
    });
  }
});
