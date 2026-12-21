import assert from 'node:assert/strict';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseFirebaseMetadata } from '../dist/adapters/firebase/export-metadata.js';
import { loadConfig, validateConfig } from '../dist/config/config.js';
import { boundedJson } from '../dist/domain/json.js';
import { LIMITS } from '../dist/domain/limits.js';
import { parseManifest, validateManifest } from '../dist/domain/manifest.js';

const config = {
  schemaVersion: 1,
  projectId: 'demo-guardian',
  firebaseConfig: 'project/firebase.json',
  backupRoot: 'backups/demo-guardian',
};

const entry = (path, bytes = 7) => ({ path, bytes, sha256: 'a'.repeat(64) });
const manifest = {
  schemaVersion: 1,
  snapshotId: '20261221T140500Z-27d5ea2a16b64f8a',
  completedAt: '2026-12-21T14:05:01.123Z',
  projectId: 'demo-guardian',
  scope: 'firestore-default-native',
  producer: {
    guardianVersion: '0.1.0', nodeVersion: '24.22.3', javaVersion: '25',
    firebaseCliVersion: '16.0.1', firestoreEmulatorVersion: '1.23.0',
  },
  files: [
    entry('firebase-export-metadata.json'),
    entry('firestore_export/firestore_export.overall_export_metadata'),
    entry('firestore_export/payload-7.0000000000000001', 0),
  ],
};

const configJson = JSON.stringify(config);
const manifestJson = JSON.stringify(manifest);
const invalidManifest = { code: 'MANIFEST_INVALID', exitCode: 3 };
const invalidConfig = { code: 'CONFIG_INVALID', exitCode: 2 };

test('F-01 config rejects numeric spellings other than schema version token 1', async (t) => {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'guardian-r2-config-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = join(root, 'guardian.json');

  await writeFile(file, configJson);
  assert.deepEqual((await loadConfig(root)).config, config);
  for (const token of ['1.0000000000000001', '1.0', '1e0', '-0', '0', '01', '"1"']) {
    await writeFile(file, configJson.replace('"schemaVersion":1', '"schemaVersion":' + token));
    await assert.rejects(loadConfig(root), invalidConfig, token);
  }
});

test('F-01 manifest rejects a rounded schema version and decimal or exponent aliases', () => {
  assert.deepEqual(parseManifest(Buffer.from(manifestJson)), manifest);
  for (const token of ['1.0000000000000001', '1.0', '1E+0', '0', '2', '"1"']) {
    const source = manifestJson.replace('"schemaVersion":1', '"schemaVersion":' + token);
    assert.throws(() => parseManifest(Buffer.from(source)), invalidManifest, token);
  }
});

test('F-01 nested inventory byte tokens must be safe canonical integers', () => {
  for (const token of [
    '7.0000000000000001', '7.25', '7.0', '7e0', '70e-1', '-0', '-1',
    '+7', '07', '7.', '.7', '1e', '1e9999', '1e-9999', '9'.repeat(400),
    '9007199254740992', '"7"',
  ]) {
    const source = manifestJson.replace('"bytes":7', '"bytes":' + token);
    assert.throws(() => parseManifest(Buffer.from(source)), invalidManifest, token);
  }
  const source = manifestJson.replace('"bytes":7', '"bytes":9007199254740991');
  assert.throws(() => parseManifest(Buffer.from(source)), {
    code: 'INPUT_LIMIT_EXCEEDED', exitCode: 2,
  });
  assert.equal(boundedJson(Buffer.from(source), LIMITS.manifestBytes, 'MANIFEST_INVALID', ['bytes']).files[0].bytes,
    Number.MAX_SAFE_INTEGER);
  const negativeZero = [...manifest.files.slice(0, 2), { ...manifest.files[2], bytes: -0 }];
  assert.throws(() => validateManifest({ ...manifest, files: negativeZero }), invalidManifest);
});

test('F-01 accepts canonical 0, 1 and 7 with escaped keys and numeric-looking strings', () => {
  const source = manifestJson.replace('"bytes":7', '"b\\u0079tes":1');
  const parsed = parseManifest(Buffer.from(source));
  assert.deepEqual(parsed.files.map((file) => file.bytes), [1, 7, 0]);
  assert.equal(parsed.files[2].path, manifest.files[2].path);
  const nested = Buffer.from('{"items":[{"bytes":7,"note":"[\\"bytes\\":7e0]"}]}');
  assert.equal(boundedJson(nested, 1024, 'MANIFEST_INVALID', ['bytes']).items[0].note, '["bytes":7e0]');
});

test('F-01 retains JSON duplicate, UTF-8 and depth checks and opt-in integer policy', () => {
  const duplicated = manifestJson.replace('"bytes":7', '"bytes":7,"b\\u0079tes":7');
  assert.throws(() => parseManifest(Buffer.from(duplicated)), invalidManifest);
  assert.throws(() => parseManifest(Buffer.from([0xff])), invalidManifest);
  const depth = LIMITS.jsonDepth + 1;
  assert.throws(() => parseManifest(Buffer.from('['.repeat(depth) + ']'.repeat(depth))), {
    code: 'INPUT_LIMIT_EXCEEDED', exitCode: 2,
  });
  assert.deepEqual(boundedJson(Buffer.from('{"bytes":7e0,"other":-1.5}'), 1024, 'FIREBASE_METADATA_INVALID'), {
    bytes: 7, other: -1.5,
  });
});

test('F-03 exact manifest shape includes enumerable, hidden and symbol properties', () => {
  assert.deepEqual(validateManifest(JSON.parse(manifestJson)), manifest);
  assert.deepEqual(validateManifest(Object.freeze({ ...manifest })), manifest);
  const { schemaVersion, ...missing } = manifest;
  for (const value of [
    { ...manifest, annotation: true },
    Object.defineProperty({ ...manifest }, 'annotation', { value: true }),
    { ...manifest, [Symbol('annotation')]: true },
    missing,
    Object.create(manifest),
    Object.assign(Object.create(null), manifest),
    Object.assign(Object.create({ annotation: true }), manifest),
    Object.defineProperty({ ...manifest }, 'schemaVersion', { value: schemaVersion, enumerable: false }),
  ]) {
    assert.throws(() => validateManifest(value), invalidManifest);
  }
});

test('F-03 rejects expected and unexpected accessors without running getters', () => {
  let called = 0;
  const accessor = { enumerable: true, get: () => { called++; return 1; } };
  assert.throws(() => validateManifest(Object.defineProperty({ ...manifest }, 'schemaVersion', accessor)), invalidManifest);
  assert.throws(() => validateManifest(Object.defineProperty({ ...manifest }, 'annotation', accessor)), invalidManifest);
  const producer = Object.defineProperty({ ...manifest.producer }, 'nodeVersion', accessor);
  assert.throws(() => validateManifest({ ...manifest, producer }), invalidManifest);
  assert.throws(() => validateConfig(Object.defineProperty({ ...config }, 'schemaVersion', accessor)), invalidConfig);
  assert.equal(called, 0);
});

test('F-03 shared validators accept normal config and Firebase data and reject extras', async () => {
  assert.deepEqual(validateConfig(JSON.parse(configJson)), config);
  const unknown = Object.defineProperty({ ...config }, Symbol('annotation'), { value: true });
  assert.throws(() => validateConfig(unknown), invalidConfig);
  const fixture = await readFile(new URL('./fixtures/firebase-export-metadata.json', import.meta.url));
  const metadata = JSON.parse(fixture);
  assert.deepEqual(parseFirebaseMetadata(fixture), metadata);
  assert.throws(() => parseFirebaseMetadata(Buffer.from(JSON.stringify({ ...metadata, annotation: true }))), {
    code: 'FIREBASE_METADATA_INVALID', exitCode: 3,
  });
});
