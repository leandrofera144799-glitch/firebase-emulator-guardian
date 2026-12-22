import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const builds = Object.fromEntries(['r1', 'r2'].map((id) => [id, resolve(process.env['AUDIT_' + id.toUpperCase()])]));
export const preview = '0.1.0-preview.1';
export const stable = '0.1.0';
export const project = 'demo-version-audit';
export const payload = 'firestore_export/chunks/payload';
export const backupArgs = [
  'backup', '--project=' + project, '--source=exports/ready', '--java=25', '--confirm-complete-quiescent',
];
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const packageData = async (build) => JSON.parse(await readFile(join(builds[build], 'package.json')));
export const domain = async (build) => import(pathToFileURL(join(builds[build], 'dist/domain/manifest.js')).href);

export async function inventory(root) {
  const rows = {};
  async function walk(path, key) {
    const observed = await lstat(path, { bigint: true });
    assert.ok(observed.isDirectory() || (observed.isFile() && observed.nlink === 1n));
    const identity = [observed.dev, observed.ino, observed.birthtimeNs].map(String).join(':');
    if (observed.isDirectory()) {
      rows[key + '/'] = { identity };
      for (const child of (await readdir(path)).sort()) await walk(join(path, child), key ? key + '/' + child : child);
    } else {
      const bytes = await readFile(path);
      rows[key] = { identity, size: bytes.length, sha256: digest(bytes) };
    }
  }
  await walk(root, '');
  return rows;
}

export const content = (tree) => Object.fromEntries(Object.entries(tree).map(([path, { identity, ...rest }]) => [path, rest]));

export async function workspace(t) {
  const root = await mkdtemp(join(await realpath(process.env.TMPDIR), 'guardian-g3e-r2-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const at = (...segments) => join(root, ...segments);
  const put = (path, bytes) => writeFile(at(path), bytes, { flag: 'wx' });
  const gen = (id) => at('store', 'snapshots', id);
  const snap = (id) => '--snapshot=' + id;
  const readManifest = async (id) => JSON.parse(await readFile(join(gen(id), 'manifest.json')));
  const restoreArgs = (id, dest = 'trial') => ['restore', snap(id), '--destination=recovery/' + dest, '--confirm-disposable'];
  for (const dir of ['exports/ready/firestore_export/chunks', 'recovery/third-party', 'store']) {
    await mkdir(at(dir), { recursive: true, mode: 0o700 });
  }
  await put('guardian.json', JSON.stringify({ schemaVersion: 1, projectId: project, firebaseConfig: 'firebase.json', backupRoot: 'store' }));
  await put('firebase.json', '{}');
  await put('exports/ready/firebase-export-metadata.json', JSON.stringify({
    version: '16.0.1',
    firestore: {
      version: '1.23.0', path: 'firestore_export',
      metadata_file: 'firestore_export/firestore_export.overall_export_metadata',
    },
  }));
  await put('exports/ready/firestore_export/firestore_export.overall_export_metadata', 'synthetic envelope payload');
  await put('exports/ready/' + payload, Buffer.from([0, 15, 255, 10, 200]));
  await put('exports/ready/firestore_export/chunks/other', 'ação 漢字\n');
  await put('recovery/third-party/preserve.txt', 'ordinary unrelated synthetic object\n');
  const baseline = await inventory(at('recovery', 'third-party'));
  const source = await inventory(at('exports', 'ready'));

  function run(build, args, { code = 0, diagnostic, json = true } = {}) {
    const whole = args[0].startsWith('--') ? args : [...args, '--config=guardian.json', ...(json ? ['--json'] : [])];
    const raw = spawnSync(process.execPath, [join(builds[build], 'dist/cli/bin.js'), ...whole], {
      cwd: root, encoding: 'utf8', timeout: 10_000,
    });
    assert.ifError(raw.error);
    assert.equal(raw.signal, null);
    assert.equal(raw.status, code, JSON.stringify({ build, args, stdout: raw.stdout, stderr: raw.stderr }));
    assert.ok(!(raw.stdout + raw.stderr).includes(root), 'private fixture path exposed');
    if (args[0].startsWith('--')) return raw.stdout;
    if (json) {
      assert.equal(raw.stderr, '');
      const observed = JSON.parse(raw.stdout);
      assert.equal(observed.exitCode, code);
      assert.equal(observed.schemaVersion, 1);
      assert.equal(observed.command, args[0]);
      if (diagnostic) assert.equal(observed.diagnostic.code, diagnostic);
      else assert.equal(observed.diagnostic, undefined);
      return observed;
    }
    if (diagnostic) assert.ok(raw.stderr.startsWith(diagnostic + ': '), raw.stderr);
    else assert.equal(raw.stderr, '');
    return raw.stdout ? JSON.parse(raw.stdout) : undefined;
  }

  async function backup(build) {
    const saved = run(build, backupArgs).result;
    assert.equal(saved.publication, 'published');
    assert.equal(saved.durability, 'confirmed');
    assert.ok(saved.snapshotId);
    const manifest = await readManifest(saved.snapshotId);
    const expected = build === 'r1' ? stable : preview;
    assert.equal(manifest.schemaVersion, 1);
    assert.equal(manifest.producer.guardianVersion, expected);
    assert.equal(saved.provenance.guardian.version, expected);
    assert.equal(manifest.producer.nodeVersion, process.versions.node);
    assert.deepEqual(content(await inventory(join(gen(saved.snapshotId), 'export'))), content(source));
    assert.deepEqual(Object.fromEntries(manifest.files.map((row) => [row.path, row.sha256])),
      Object.fromEntries(Object.entries(source).filter(([, row]) => row.sha256).map(([k, row]) => [k, row.sha256])));
    return saved.snapshotId;
  }

  return {
    at, put, gen, snap, restoreArgs, run, backup, readManifest,
    async unchanged() {
      assert.deepEqual(await inventory(at('recovery', 'third-party')), baseline);
      assert.deepEqual(await inventory(at('exports', 'ready')), source);
    },
    async compareCopy(id, dest) {
      const saved = await inventory(join(gen(id), 'export'));
      assert.deepEqual(content(await inventory(at('recovery', dest, 'export'))), content(saved));
    },
    async noLease() {
      assert.ok(!(await readdir(at('store'))).includes('.lock'));
    },
  };
}
