import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { parseFirebaseMetadata, validateFirebaseExport } from '../dist/adapters/firebase/export-metadata.js';
import { FIREBASE_FORMAT } from '../dist/domain/firebase-format.js';
import { LIMITS } from '../dist/domain/limits.js';

const fixture = await readFile(new URL('./fixtures/firebase-export-metadata.json', import.meta.url));
const envelope = JSON.parse(fixture.toString('utf8'));
const encode = (value) => Buffer.from(JSON.stringify(value));

async function exportRoot(t) {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'guardian-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('pinned Windows-observed metadata shape parses with bounded UTF-8 JSON', () => {
  assert.deepEqual(parseFirebaseMetadata(fixture), envelope);
  const exactLimit = Buffer.from(fixture.toString('utf8').padEnd(LIMITS.firebaseMetadataBytes));
  assert.deepEqual(parseFirebaseMetadata(exactLimit), envelope);
  assert.throws(() => parseFirebaseMetadata(Buffer.concat([exactLimit, Buffer.from(' ')])), {
    code: 'INPUT_LIMIT_EXCEEDED',
  });
});

test('malformed JSON and schema drift fail closed', () => {
  for (const bytes of [
    Buffer.from(''), Buffer.from('{'), Buffer.from([0xff]), encode(null), encode([]), encode({}),
    Buffer.from(fixture.toString().replace('"firestore": {', '"firestore": { "vers\\u0069on": "999.0.0", ')),
    encode({ ...envelope, auth: {} }),
    encode({ ...envelope, version: 16 }),
    encode({ ...envelope, firestore: { ...envelope.firestore, metadata_file: null } }),
    encode({ ...envelope, firestore: { ...envelope.firestore, unknown: true } }),
    encode({ ...envelope, firestore: { ...envelope.firestore, path: 'other' } }),
    encode({ ...envelope, firestore: { ...envelope.firestore, metadata_file: 'other/regular' } }),
  ]) {
    assert.throws(() => parseFirebaseMetadata(bytes), { code: 'FIREBASE_METADATA_INVALID', exitCode: 3 });
  }
});

test('unknown advertised CLI and emulator versions are independently rejected', () => {
  for (const candidate of [
    { ...envelope, version: '15.40.0' },
    { ...envelope, firestore: { ...envelope.firestore, version: '999.0.0' } },
    { ...envelope, firestore: { ...envelope.firestore, version: '1.22.0' } },
  ]) {
    assert.throws(() => parseFirebaseMetadata(encode(candidate)), {
      code: 'FIREBASE_VERSION_UNSUPPORTED', exitCode: 5,
    });
  }
  assert.throws(() => parseFirebaseMetadata(encode({ ...envelope, version: 'x'.repeat(65) })), {
    code: 'INPUT_LIMIT_EXCEEDED',
  });
});

test('unsafe references are rejected before filesystem access', () => {
  for (const unsafe of ['../file', '/file', 'C:/file', 'firestore_export\\file', 'x//y', 'dir/CON']) {
    for (const field of ['path', 'metadata_file']) {
      const firestore = { ...envelope.firestore, [field]: unsafe };
      assert.throws(() => parseFirebaseMetadata(encode({ ...envelope, firestore })), { code: 'UNSAFE_PATH' });
    }
  }
});

test('empty root and payload without an envelope both fail with missing metadata', async (t) => {
  const root = await exportRoot(t);
  await assert.rejects(validateFirebaseExport(root), { code: 'FIREBASE_METADATA_MISSING', exitCode: 3 });
  const binary = join(root, FIREBASE_FORMAT.binaryMetadataPath);
  await mkdir(dirname(binary));
  await writeFile(binary, 'synthetic binary placeholder');
  await assert.rejects(validateFirebaseExport(root), { code: 'FIREBASE_METADATA_MISSING' });
});

test('required binary metadata must be present, ordinary and nonempty', async (t) => {
  const root = await exportRoot(t);
  await writeFile(join(root, FIREBASE_FORMAT.envelopePath), fixture);
  await assert.rejects(validateFirebaseExport(root), { code: 'FIREBASE_BINARY_METADATA_MISSING' });
  const binary = join(root, FIREBASE_FORMAT.binaryMetadataPath);
  await mkdir(dirname(binary));
  await mkdir(binary);
  await assert.rejects(validateFirebaseExport(root), { code: 'UNSAFE_FILESYSTEM_ENTRY' });
  await rm(binary, { recursive: true });
  await writeFile(binary, '');
  await assert.rejects(validateFirebaseExport(root), { code: 'FIREBASE_BINARY_METADATA_INVALID' });
});

test('synthetic two-file envelope passes structure without decoding binary payload', async (t) => {
  const root = await exportRoot(t);
  const binary = join(root, FIREBASE_FORMAT.binaryMetadataPath);
  await mkdir(dirname(binary));
  await writeFile(binary, Buffer.from([0xff, 0x00, 0xaa]));
  await writeFile(join(root, FIREBASE_FORMAT.envelopePath), fixture);
  assert.deepEqual(await validateFirebaseExport(root), envelope);
});
