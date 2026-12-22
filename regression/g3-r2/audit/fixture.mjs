import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';

export const sha = (data) => createHash('sha256').update(data).digest('hex');
export const stableId = async (name) => {
  const s = await lstat(name, { bigint: true });
  return [s.dev, s.ino, s.birthtimeNs].map(String).join('/');
};
export const project = 'demo-audit-fixture';
export const config = {
  schemaVersion: 1, projectId: project, firebaseConfig: 'firebase.json', backupRoot: 'store',
};
export const payload = 'firestore_export/chunks/part-0.dat';

export async function inventory(root) {
  assert.equal(await realpath(root), root);
  const tree = {};
  async function walk(dir, relative = '') {
    const entries = (await readdir(dir)).sort();
    for (const entry of entries) {
      const path = join(dir, entry);
      const name = relative + entry;
      const info = await lstat(path, { bigint: true });
      assert.ok(info.isDirectory() || (info.isFile() && info.nlink === 1n), name);
      const id = await stableId(path);
      if (info.isDirectory()) {
        tree[name + '/'] = { id };
        await walk(path, name + '/');
      } else {
        const data = await readFile(path);
        tree[name] = { id, bytes: data.length, sha: sha(data) };
      }
      assert.deepEqual(await lstat(path, { bigint: true }).then(({ ino, dev, mtimeNs, ctimeNs }) =>
        [ino, dev, mtimeNs, ctimeNs]), [info.ino, info.dev, info.mtimeNs, info.ctimeNs]);
    }
    assert.deepEqual((await readdir(dir)).sort(), entries);
  }
  await walk(root);
  return tree;
}

export function content(tree) {
  return Object.fromEntries(Object.entries(tree).map(([p, { id, ...entry }]) => [p, entry]));
}

export async function createFixture(t) {
  const parent = await realpath(process.env.TMPDIR);
  const root = await mkdtemp(join(parent, 'g3e-fixture-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const at = (...names) => join(root, ...names);
  const put = (name, bytes) => writeFile(at(name), bytes, { flag: 'wx' });
  const cli = resolve(process.env.AUDIT_CHECKOUT, 'dist/cli/bin.js');
  const preload = new URL('./faults.mjs', import.meta.url).href;
  for (const dir of ['exports/completed/firestore_export/chunks', 'store', 'recovery', 'held']) {
    await mkdir(at(dir), { recursive: true, mode: 0o700 });
  }
  await put('guardian.json', JSON.stringify(config));
  await put('firebase.json', '{}');
  await put('exports/completed/firebase-export-metadata.json', JSON.stringify({
    version: '16.0.1',
    firestore: { version: '1.23.0', path: 'firestore_export',
      metadata_file: 'firestore_export/firestore_export.overall_export_metadata' },
  }));
  await put('exports/completed/firestore_export/firestore_export.overall_export_metadata', 'metadata-fixture\n');
  await put('exports/completed/' + payload, Buffer.from([0, 10, 127, 128, 255]));
  await put('exports/completed/firestore_export/chunks/part-1.dat', 'ação e 漢字\n');
  await put('recovery/third-party.txt', 'third-party bytes\n');
  const marker = await inventory(at('recovery'));
  const backupArgs = ['backup', '--project=' + project, '--source=exports/completed',
    '--java=25', '--confirm-complete-quiescent'];
  function command(args, mode, cwd = root, json = true) {
    const nodeArgs = [...(mode ? ['--import', preload] : []), cli, ...args, '--config=guardian.json',
      ...(json ? ['--json'] : [])];
    const env = { ...process.env, AUDIT_FIXTURE: root, AUDIT_FAULT: mode ?? '' };
    return { nodeArgs, options: { cwd, env, encoding: 'utf8', timeout: 12_000 } };
  }
  function run(args, mode, cwd, json = true) {
    const { nodeArgs, options } = command(args, mode, cwd, json);
    const raw = spawnSync(process.execPath, nodeArgs, options);
    assert.ifError(raw.error);
    assert.ok(!(raw.stdout + raw.stderr).includes(root + sep), 'leak of fixture path');
    if (!json || raw.signal || mode === 'output-lost') return raw;
    assert.equal(raw.stderr, '');
    const out = JSON.parse(raw.stdout);
    assert.equal(out.exitCode, raw.status);
    assert.equal(out.schemaVersion, 1);
    return out;
  }
  assert.equal(run([...backupArgs, '--dry-run']).exitCode, 0);
  assert.deepEqual(await readdir(at('store')), []);
  const backup = run(backupArgs);
  assert.equal(backup.exitCode, 0);
  assert.equal(backup.result.publication, 'published');
  assert.equal(backup.result.durability, 'confirmed');
  const id = backup.result.snapshotId;
  const generation = at('store', 'snapshots', id);
  const original = await inventory(generation);
  const snapshot = '--snapshot=' + id;
  const restoreArgs = (name = 'trial') => ['restore', snapshot, '--destination=recovery/' + name,
    '--confirm-disposable'];
  return {
    at, put, run, command, snapshot, restoreArgs, backupArgs, id, generation,
    verify: () => run(['verify', snapshot]),
    restore: (mode, name) => run(restoreArgs(name), mode),
    expected: content(await inventory(join(generation, 'export'))),
    async preserve() {
      assert.deepEqual(await inventory(generation), original);
      assert.deepEqual((await inventory(at('recovery')))['third-party.txt'], marker['third-party.txt']);
    },
  };
}
