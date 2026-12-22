import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, lstat, mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const checkout = fileURLToPath(new URL('../../', import.meta.url));
const npm = process.env.npm_execpath;
assert.ok(npm, 'Run using npm run test:package');
const scratch = await mkdtemp(join(await realpath(tmpdir()), 'guardian-pack-'));
function call(executable, args, cwd) {
  const result = spawnSync(executable, args, { cwd, encoding: 'utf8', timeout: 90_000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}
function npmCall(args) {
  const result = call(process.execPath, [npm, ...args, '--cache', join(scratch, 'cache')], checkout);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}
try {
  const [packed] = JSON.parse(npmCall(['pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', scratch]));
  const names = packed.files.map(({ path }) => path);
  for (const expected of ['LICENSE', 'README.md', 'package.json', 'dist/cli/bin.js',
    'examples/synthetic/setup.mjs', 'docs/g3-r2/LEASE-RECOVERY-PROCEDURE.md',
    'docs/g3-r3/COMPATIBILITY-MATRIX.md', 'docs/g3-r3/RELEASE-READINESS.md', 'docs/g3-r3/DOWNGRADE-COMPATIBILITY.md', 'docs/pt-BR/QUICKSTART.md']) {
    assert.ok(names.includes(expected), expected);
  }
  assert.ok(names.every((name) => /^(LICENSE|README\.md|CONTRIBUTING\.md|SECURITY\.md|CODE_OF_CONDUCT\.md|CHANGELOG\.md|package\.json|dist\/[\w/-]+\.js|docs\/[\w/.-]+\.(?:md|csv)|examples\/synthetic\/setup\.mjs)$/.test(name)));
  const prefix = join(scratch, 'installed');
  npmCall(['install', '--prefix', prefix, '--offline', '--ignore-scripts', '--no-audit', '--no-fund', join(scratch, packed.filename)]);
  const modules = join(prefix, 'node_modules');
  const local = join(modules, packed.name);
  const metadata = JSON.parse(await readFile(join(local, 'package.json'), 'utf8'));
  assert.equal(Object.hasOwn(metadata, 'private'), false);
  assert.deepEqual(metadata.publishConfig, { access: 'public', tag: 'preview' });
  assert.equal(metadata.name, 'firebase-emulator-guardian');
  assert.deepEqual(metadata.bin, { 'firebase-emulator-guardian': './dist/cli/bin.js' });
  assert.equal(metadata.license, 'MIT');
  assert.equal(metadata.version, '0.1.0-preview.1');
  assert.equal(metadata.engines.node, '24.x');
  assert.deepEqual(metadata.dependencies ?? {}, {});
  const bin = join(local, metadata.bin[packed.name]);
  assert.match(await readFile(bin, 'utf8'), /^#!\/usr\/bin\/env node/);
  const shim = join(modules, '.bin', packed.name);
  const posix = process.platform !== 'win32';
  if (posix) assert.ok((await lstat(shim)).isSymbolicLink());
  else await access(shim + '.cmd');

  const setup = call(process.execPath, [join(local, 'examples/synthetic/setup.mjs'), scratch], scratch);
  assert.equal(setup.status, 0, setup.stderr);
  const cwd = setup.stdout.trim();
  const run = (...args) => call(posix ? shim : process.execPath, posix ? args : [bin, ...args], cwd);
  assert.equal(run('--version').stdout.trim(), metadata.version);
  assert.match(run('--help').stdout, /Usage:/);
  const json = (args, expected = 0) => {
    const out = run(...args, '--config=guardian.json', '--json');
    assert.equal(out.status, expected, out.stderr + out.stdout);
    assert.equal(out.stderr, '');
    return JSON.parse(out.stdout).result;
  };
  assert.equal(json(['doctor']).store.lock, 'absent');
  const backup = json(['backup', '--project=demo-guardian', '--source=exports/completed', '--java=25',
    '--confirm-complete-quiescent'], posix ? 0 : 6);
  assert.equal(backup.publication, 'published');
  const snapshot = '--snapshot=' + backup.snapshotId;
  assert.equal(json(['list']).snapshots[0].snapshotId, backup.snapshotId);
  assert.equal(json(['verify', snapshot]).integrity, 'verified-against-manifest');
  assert.equal(json(['restore', snapshot, '--destination=recovery/first', '--confirm-disposable']).status, 'prepared');
  assert.ok((await readFile(join(cwd, 'recovery/first/export/firestore_export/firestore_export.overall_export_metadata'), 'utf8'))
    .startsWith('synthetic bytes'));
  const invalid = run('verify', '--config=guardian.json', '--snapshot=invalid');
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /^UNSAFE_PATH:/);
  console.log(JSON.stringify({ status: 'PASS', package: metadata.name, version: metadata.version,
    files: names.toSorted(), packedBytes: packed.size, unpackedBytes: packed.unpackedSize, posixShimExecuted: posix }, null, 2));
} finally {
  await rm(scratch, { recursive: true, force: true });
}
