import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { link, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, parse } from 'node:path';
import { test } from 'node:test';
import { loadConfig, validateConfig } from '../dist/config/config.js';
import { LIMITS } from '../dist/domain/limits.js';
import { relativePath } from '../dist/domain/relative-path.js';
import { inspectRootedFile } from '../dist/filesystem/rooted-file.js';

const config = {
  schemaVersion: 1,
  projectId: 'demo-guardian',
  firebaseConfig: 'firebase.json',
  backupRoot: 'local backups/demo-guardian',
};

async function workspace(t) {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'guardian-config-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('schema v1 accepts explicit demo configuration', () => {
  assert.deepEqual(validateConfig(config), config);
  assert.equal(validateConfig({ ...config, projectId: 'demo-x' }).projectId, 'demo-x');
});

test('configuration rejects unknown keys, types, versions, aliases and overlapping targets', () => {
  for (const value of [
    null, [], {}, { ...config, extra: true }, { ...config, schemaVersion: '1' },
    { ...config, schemaVersion: 2 }, { ...config, backupRoot: 'FIREBASE.JSON' },
    { ...config, backupRoot: 'firebase.json/staging' },
    { ...config, firebaseConfig: 'local backups/demo-guardian/firebase.json' },
    ...['production-x', 'demo-', 'demo-X', 'demo-x-', 'demo-x\n', 'demo-' + 'x'.repeat(26)]
      .map((projectId) => ({ ...config, projectId })),
  ]) {
    assert.throws(() => validateConfig(value), { code: 'CONFIG_INVALID' });
  }
  assert.throws(() => validateConfig({ ...config, backupRoot: '../backups' }), { code: 'UNSAFE_PATH' });
});

test('portable relative path grammar rejects ambiguous and unconfined names', () => {
  assert.equal(relativePath('space directory/.safe/file-1.txt'), 'space directory/.safe/file-1.txt');
  for (const path of [
    null, '', '.', '..', '/root', 'C:/root', 'C:root', 'x\\y', '\\\\host\\share', '//host/share',
    'x/../y', 'x/./y', 'x//y', 'x/', 'x:stream', 'x?q', 'NUL.txt', 'x/AUX',
    'x/COM1.more.txt', 'LPT9 .txt', 'x. ', 'x.', ' x', '-x', 'x\0y', 'x\ny', 'café',
  ]) {
    assert.throws(() => relativePath(path), { code: 'UNSAFE_PATH' }, String(path));
  }
});

test('path depth, segment and total length limits are enforced', () => {
  const maxPath = 'x'.repeat(119) + '/' + 'y'.repeat(120);
  assert.equal(relativePath(maxPath).length, LIMITS.relativePathLength);
  for (const path of [
    maxPath + 'x', 'a'.repeat(LIMITS.pathSegmentLength + 1), 'x/'.repeat(LIMITS.pathDepth) + 'y',
  ]) {
    assert.throws(() => relativePath(path), { code: 'INPUT_LIMIT_EXCEEDED' });
  }
});

test('configuration paths are anchored at the selected file directory', async (t) => {
  const root = await workspace(t);
  const directory = join(root, 'with spaces');
  await mkdir(directory);
  await writeFile(join(directory, 'settings.json'), JSON.stringify(config));
  assert.deepEqual(await loadConfig(root, 'with spaces/settings.json'), { config, directory });
  await assert.rejects(loadConfig(root, '../settings.json'), { code: 'UNSAFE_PATH' });
  const absoluteConfig = join(parse(directory).root, 'settings.json');
  await assert.rejects(loadConfig(root, absoluteConfig), { code: 'UNSAFE_PATH' });
});

test('configuration rejects missing, invalid JSON, invalid UTF-8 and self-references', async (t) => {
  const root = await workspace(t);
  const file = join(root, 'guardian.json');
  await assert.rejects(loadConfig(root), { code: 'CONFIG_MISSING' });
  for (const contents of ['{', Buffer.from([0xff]), '\uFEFF' + JSON.stringify(config),
    JSON.stringify(config).replace('{', '{"project\\u0049d":"demo-other",'),
    JSON.stringify({ ...config, firebaseConfig: 'guardian.json' }),
    JSON.stringify({ ...config, backupRoot: 'GUARDIAN.JSON/subdirectory' })]) {
    await writeFile(file, contents);
    await assert.rejects(loadConfig(root), { code: 'CONFIG_INVALID' });
  }
});

test('bounded reads accept the exact config limit and reject one extra byte', async (t) => {
  const root = await workspace(t);
  const body = JSON.stringify(config).padEnd(LIMITS.configBytes);
  const file = join(root, 'guardian.json');
  await writeFile(file, body);
  assert.deepEqual((await loadConfig(root)).config, config);
  await writeFile(file, body + ' ');
  await assert.rejects(loadConfig(root), { code: 'INPUT_LIMIT_EXCEEDED' });
});

test('directories and multiply linked regular files are rejected as config inputs', async (t) => {
  const root = await workspace(t);
  await mkdir(join(root, 'directory'));
  await assert.rejects(loadConfig(root, 'directory'), { code: 'UNSAFE_FILESYSTEM_ENTRY' });
  await writeFile(join(root, 'regular.json'), JSON.stringify(config));
  await link(join(root, 'regular.json'), join(root, 'linked.json'));
  await assert.rejects(loadConfig(root, 'linked.json'), { code: 'UNSAFE_FILESYSTEM_ENTRY' });
});

test('directory links and junctions cannot redirect rooted reads', async (t) => {
  const root = await workspace(t);
  const target = await workspace(t);
  const redirect = join(root, 'link');
  await writeFile(join(target, 'guardian.json'), JSON.stringify(config));
  await symlink(target, redirect, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(loadConfig(root, 'link/guardian.json'), { code: 'UNSAFE_FILESYSTEM_ENTRY' });
  await assert.rejects(loadConfig(redirect), { code: 'UNSAFE_FILESYSTEM_ENTRY' });
});

test('symbolic links to files are rejected', { skip: process.platform === 'win32' }, async (t) => {
  const root = await workspace(t);
  const target = await workspace(t);
  await writeFile(join(target, 'guardian.json'), JSON.stringify(config));
  await symlink(join(target, 'guardian.json'), join(root, 'guardian.json'));
  await assert.rejects(loadConfig(root), { code: 'UNSAFE_FILESYSTEM_ENTRY' });
  await symlink(join(target, 'absent.json'), join(root, 'dangling.json'));
  await assert.rejects(loadConfig(root, 'dangling.json'), { code: 'UNSAFE_FILESYSTEM_ENTRY' });
});

test('a special file is rejected before opening', { skip: process.platform !== 'linux' }, async (t) => {
  const root = await workspace(t);
  execFileSync('mkfifo', [join(root, 'pipe')]);
  await assert.rejects(inspectRootedFile(root, 'pipe', 'CONFIG_MISSING'), { code: 'UNSAFE_FILESYSTEM_ENTRY' });
});
