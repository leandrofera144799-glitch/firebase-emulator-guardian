import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { backupArgs, builds, domain, inventory, packageData, payload, preview, stable, workspace } from './fixture-versoes.mjs';

const bad = (json = true) => ({ json, code: 3, diagnostic: 'MANIFEST_INVALID' });
const capped = { code: 2, diagnostic: 'INPUT_LIMIT_EXCEEDED' };
const busy = (json = true) => ({ json, code: 4, diagnostic: 'STORE_LOCKED' });
const versionAtLength = (length, tagged = true) => {
  const suffix = tagged ? '.0.0-preview.1' : '.0.0';
  return '1'.repeat(length - suffix.length) + suffix;
};

const variants = [
  ['uppercase-preview', '1.2.3-Preview.1'], ['missing-counter', '1.2.3-preview'],
  ['missing-counter-dot', '1.2.3-preview1'], ['missing-counter-value', '1.2.3-preview.'],
  ['negative-counter', '1.2.3-preview.-1'], ['trailing-dot', '1.2.3-preview.1.'],
  ['extra-identifiers', '1.2.3-preview.1.alpha'], ['build-metadata', '1.2.3-preview.1+build'],
  ['rc-label', '1.2.3-rc.1'], ['only-two-components', '1.2-preview.1'],
  ['component-leading-zero', '01.2.3-preview.1'], ['minor-leading-zero', '1.02.3-preview.1'],
  ['patch-leading-zero', '1.2.03-preview.1'], ['counter-leading-zero', '1.2.3-preview.01'],
  ['stable-leading-zero', '1.02.3'], ['leading-space', ' 1.2.3-preview.1'],
  ['trailing-space', '1.2.3-preview.1 '], ['internal-space', '1.2.3-preview. 1'],
  ['tab', '1.2.3-preview.1\t'], ['lf', '1.2.3-preview.1\n'],
  ['cr', '1.2.3-preview.1\r'], ['crlf', '1.2.3-preview.1\r\n'],
  ['embedded-line', '1.2.3-preview.\n1'], ['unicode-line-separator', '1.2.3-preview.1\u2028'],
  ['unicode-paragraph-separator', '1.2.3-preview.1\u2029'], ['nul', '1.2.3-preview.1\0'],
  ['vertical-tab', '1.2.3-preview.1\v'], ['escape', '1.2.3-preview.1\x1b'],
  ['bom', '\ufeff1.2.3-preview.1'], ['no-break-space', '1.2.3-preview.1\xa0'],
  ['unicode-digits', '1.2.3-preview.１'], ['empty', ''],
  ['number', 123], ['null', null], ['object', {}], ['array', ['1.2.3-preview.1']],
  ['boolean', true], ['missing', undefined],
];

test('V01 package, real CLI, and written preview manifest agree', async (t) => {
  const f = await workspace(t);
  assert.equal((await packageData('r2')).version, preview);
  assert.equal(f.run('r2', ['--version']), preview + '\n');
  assert.equal(f.run('r1', ['--version']), stable + '\n');
  const id = await f.backup('r2');
  const parsed = (await domain('r2')).parseManifest(await readFile(join(f.gen(id), 'manifest.json')));
  assert.equal(parsed.producer.guardianVersion, preview);
  assert.equal(parsed.snapshotId, id);
  await f.noLease();
});

for (const [index, write] of ['r1', 'r2'].entries()) {
  test('V0' + (index + 2) + ' R2 verifies and restores the actual ' + write + ' generation', async (t) => {
    const f = await workspace(t);
    const id = await f.backup(write);
    const bytes = await readFile(join(f.gen(id), 'manifest.json'));
    assert.equal((await domain('r2')).parseManifest(bytes).producer.guardianVersion, write === 'r1' ? stable : preview);
    const before = await inventory(f.gen(id));
    const checked = f.run('r2', ['verify', f.snap(id)], { json: false });
    assert.equal(checked.integrity, 'verified-against-manifest');
    assert.equal(checked.nativeRecovery, 'not-qualified');
    const prepared = f.run('r2', f.restoreArgs(id)).result;
    assert.deepEqual([prepared.status, prepared.lock, prepared.integrity], ['prepared', 'released', 'verified-against-manifest']);
    await f.compareCopy(id, 'trial');
    await f.noLease();
    assert.deepEqual(await inventory(f.gen(id)), before);
    await f.unchanged();
  });
}

test('V04 R2 lists both generations with the structural-only contract', async (t) => {
  const f = await workspace(t);
  const ids = [await f.backup('r1'), await f.backup('r2')].sort();
  for (const json of [false, true]) {
    const out = f.run('r2', ['list'], { json });
    const result = json ? out.result : out;
    assert.deepEqual(result.snapshots.map((row) => row.snapshotId), ids);
    assert.ok(result.snapshots.every((row) => row.integrity === 'not-verified' && row.nativeRecovery === 'not-qualified'));
  }
  await f.noLease();
  await f.unchanged();
});

test('V05 R1 rejects the preview and whole mixed listing in both output modes', async (t) => {
  const f = await workspace(t);
  await f.backup('r1');
  const id = await f.backup('r2');
  const before = await inventory(f.at('store', 'snapshots'));
  const bytes = await readFile(join(f.gen(id), 'manifest.json'));
  const old = await domain('r1');
  assert.throws(() => old.parseManifest(bytes), { code: 'MANIFEST_INVALID' });
  for (const json of [false, true]) {
    const list = f.run('r1', ['list'], bad(json));
    assert.equal(json ? list.result : list, undefined);
    f.run('r1', ['verify', f.snap(id)], bad(json));
    const outcome = f.run('r1', f.restoreArgs(id), bad(json));
    assert.equal((json ? outcome.result : outcome).preparation, 'not-prepared');
    assert.equal((json ? outcome.result : outcome).lock, 'released');
  }
  await f.noLease();
  assert.deepEqual(await readdir(f.at('recovery')), ['third-party']);
  assert.deepEqual(await inventory(f.at('store', 'snapshots')), before);
  await f.unchanged();
});

test('V06 R1 still verifies and restores a known stable ID in a mixed store', async (t) => {
  const f = await workspace(t);
  const original = await f.backup('r1');
  await f.backup('r2');
  const before = await inventory(f.at('store', 'snapshots'));
  assert.equal(f.run('r1', ['verify', f.snap(original)]).result.integrity, 'verified-against-manifest');
  assert.equal(f.run('r1', f.restoreArgs(original)).result.lock, 'released');
  await f.compareCopy(original, 'trial');
  assert.deepEqual(await inventory(f.at('store', 'snapshots')), before);
  await f.noLease();
  await f.unchanged();
});

test('V07 downgrade backup appends a stable generation without repairing or replacing anything', async (t) => {
  const f = await workspace(t);
  const ids = [await f.backup('r1'), await f.backup('r2')];
  const prior = await Promise.all(ids.map((id) => inventory(f.gen(id))));
  const third = await f.backup('r1');
  assert.ok(!ids.includes(third));
  f.run('r1', ['list'], bad());
  assert.deepEqual(f.run('r2', ['list']).result.snapshots.map((row) => row.snapshotId),
    [...ids, third].sort());
  for (const [index, id] of ids.entries()) assert.deepEqual(await inventory(f.gen(id)), prior[index]);
  await f.noLease();
  await f.unchanged();
});

test('V08 return to R2 and append preview in the mixed store', async (t) => {
  const f = await workspace(t);
  const ids = [await f.backup('r1'), await f.backup('r2'), await f.backup('r1')];
  const prior = await Promise.all(ids.map((id) => inventory(f.gen(id))));
  const fourth = await f.backup('r2');
  for (const [index, id] of [...ids, fourth].entries()) {
    assert.equal(f.run('r2', ['verify', f.snap(id)]).result.snapshotId, id);
    if (index < prior.length) assert.deepEqual(await inventory(f.gen(id)), prior[index]);
  }
  assert.equal(f.run('r2', ['list']).result.snapshots.length, 4);
  await f.noLease();
  await f.unchanged();
});

for (const [i, kind] of ['occupied', 'unconfirmed'].entries()) {
  test('V' + String(9 + i).padStart(2, '0') + ' downgrade and R2 preserve the ' + kind + ' fixture lease', async (t) => {
    const f = await workspace(t);
    const id = await f.backup('r2');
    await f.backup('r1');
    await mkdir(f.at('store', '.lock'), { mode: 0o700 });
    await f.put('store/.lock/owner', kind === 'occupied' ? 'a'.repeat(32) + '\n' : 'synthetic-invalid\n');
    const before = await inventory(f.at('store'));
    for (const build of ['r1', 'r2']) {
      for (const args of [['list'], ['verify', f.snap(id)], f.restoreArgs(id), backupArgs]) {
        f.run(build, args, busy());
        f.run(build, args, busy(false));
      }
    }
    assert.deepEqual(await inventory(f.at('store')), before);
    assert.deepEqual(await readdir(f.at('recovery')), ['third-party']);
    await f.unchanged();
  });
}

test('V11 R1 and R2 accept the same canonical stable inputs including 64 bytes', async (t) => {
  const f = await workspace(t);
  const id = await f.backup('r1');
  const value = await f.readManifest(id);
  const [a, b] = await Promise.all([domain('r1'), domain('r2')]);
  for (const version of ['0.0.0', stable, '7.18.120', '24.0.99999', versionAtLength(64, false)]) {
    value.producer.guardianVersion = version;
    const bytes = Buffer.from(JSON.stringify(value));
    assert.deepEqual(a.parseManifest(bytes), b.parseManifest(bytes));
    assert.equal(b.parseManifest(bytes).producer.guardianVersion, version);
  }
});

test('V12 preview syntax accepts numeric counter zero and large canonical strings without coercion', async (t) => {
  const f = await workspace(t);
  const value = await f.readManifest(await f.backup('r2'));
  const { validateManifest } = await domain('r2');
  for (const version of ['0.0.0-preview.0', preview, '12.4.10-preview.30', '1.2.3-preview.12345678901234567890', versionAtLength(64)]) {
    value.producer.guardianVersion = version;
    assert.equal(validateManifest(value).producer.guardianVersion, version);
  }
});

test('V13 rejects each malformed value or type through the real serialized manifest parser', async (t) => {
  const f = await workspace(t);
  const value = await f.readManifest(await f.backup('r2'));
  const { parseManifest } = await domain('r2');
  for (const [label, version] of variants) {
    value.producer.guardianVersion = version;
    assert.throws(() => parseManifest(Buffer.from(JSON.stringify(value))), { code: 'MANIFEST_INVALID' }, label);
    t.diagnostic(label + ' MANIFEST_INVALID/3');
  }
});

test('V14 V1 field, whole manifest and diagnostic precedence limits are enforced', async (t) => {
  const f = await workspace(t);
  const value = await f.readManifest(await f.backup('r2'));
  const { parseManifest, validateManifest } = await domain('r2');
  for (const version of [versionAtLength(65), versionAtLength(65, false), ' '.repeat(65), '1'.repeat(65536)]) {
    value.producer.guardianVersion = version;
    assert.throws(() => validateManifest(value), { code: 'INPUT_LIMIT_EXCEEDED' });
  }
  value.producer.guardianVersion = preview;
  const manifest = Buffer.from(JSON.stringify(value));
  const limit = 4 * 1024 * 1024;
  assert.equal(parseManifest(Buffer.concat([manifest, Buffer.alloc(limit - manifest.length, 32)])).snapshotId, value.snapshotId);
  assert.throws(() => parseManifest(Buffer.concat([manifest, Buffer.alloc(limit + 1 - manifest.length, 32)])),
    { code: 'INPUT_LIMIT_EXCEEDED' });
});

test('V15 CLI diagnostics reject malformed and oversized stored producer version with no mutation', async (t) => {
  const f = await workspace(t);
  const id = await f.backup('r2');
  const manifest = await f.readManifest(id);
  for (const [version, expected] of [['0.1.0-preview.1\n', bad()], [versionAtLength(65), capped]]) {
    manifest.producer.guardianVersion = version;
    await writeFile(join(f.gen(id), 'manifest.json'), JSON.stringify(manifest));
    const before = await inventory(f.at('store', 'snapshots'));
    for (const json of [false, true]) {
      for (const args of [['list'], ['verify', f.snap(id)], f.restoreArgs(id)]) {
        f.run('r2', args, { ...expected, json });
      }
    }
    assert.deepEqual(await inventory(f.at('store', 'snapshots')), before);
    await f.noLease();
    assert.deepEqual(await readdir(f.at('recovery')), ['third-party']);
    await f.unchanged();
  }
});

test('V16 both versions of accepted producer metadata still require payload hashes', async (t) => {
  const f = await workspace(t);
  for (const build of ['r1', 'r2']) {
    const id = await f.backup(build);
    const path = join(f.gen(id), 'export', payload);
    const bytes = await readFile(path);
    ++bytes[0];
    await writeFile(path, bytes);
    const before = await inventory(f.gen(id));
    const rejected = { code: 3, diagnostic: 'INVENTORY_MISMATCH' };
    f.run('r2', ['verify', f.snap(id)], rejected);
    f.run('r2', f.restoreArgs(id), { ...rejected, json: false });
    assert.deepEqual(await inventory(f.gen(id)), before);
  }
  assert.deepEqual(await readdir(f.at('recovery')), ['third-party']);
  await f.noLease();
  await f.unchanged();
});

test('V17 CLI and manifest use the same syntax but CLI metadata lacks the existing field length limit', async (t) => {
  const f = await workspace(t);
  const local = await mkdtemp(f.at('metadata-copy-'));
  // Altera apenas cópias locais dos JS compilados e package.json em uma fixture.
  await cp(join(builds.r2, 'dist'), join(local, 'dist'), { recursive: true, force: false, errorOnExist: true });
  const file = join(local, 'package.json');
  const meta = await packageData('r2');
  const testVersion = async (version, code, diagnostic) => {
    meta.version = version;
    await writeFile(file, JSON.stringify(meta));
    const run = spawnSync(process.execPath, [join(local, 'dist/cli/bin.js'), '--version'],
      { cwd: local, encoding: 'utf8', timeout: 10_000 });
    assert.ifError(run.error);
    assert.equal(run.status, code);
    if (diagnostic) {
      assert.equal(run.stdout, '');
      assert.match(run.stderr, /^INTERNAL_ERROR:/);
    } else {
      assert.equal(run.stdout, version + '\n');
      assert.equal(run.stderr, '');
    }
  };
  for (const version of [stable, preview, versionAtLength(64), versionAtLength(65)]) await testVersion(version, 0);
  for (const version of ['01.2.3', '1.2.3-preview.01', '1.2.3-preview.1\n', null]) await testVersion(version, 6, true);
  const value = await f.readManifest(await f.backup('r2'));
  value.producer.guardianVersion = versionAtLength(65);
  const { validateManifest } = await domain('r2');
  assert.throws(() => validateManifest(value), { code: 'INPUT_LIMIT_EXCEEDED' });
  t.diagnostic('Known boundary: a synthetic package version of length 65 is printed but rejected as producer metadata');
});

test('V18 R1 already differed on package metadata versus its manifest size and canonical syntax', async (t) => {
  const f = await workspace(t);
  const id = await f.backup('r1');
  const original = await f.readManifest(id);
  const local = await mkdtemp(f.at('metadata-r1-'));
  const executable = join(local, 'dist/cli/bin.js');
  await cp(join(builds.r1, 'dist'), join(local, 'dist'), { recursive: true, force: false, errorOnExist: true });
  const { validateManifest } = await domain('r1');
  const meta = await packageData('r1');
  for (const [version, error] of [[versionAtLength(65, false), 'INPUT_LIMIT_EXCEEDED'], ['01.2.3', 'MANIFEST_INVALID']]) {
    await writeFile(join(local, 'package.json'), JSON.stringify({ ...meta, version }));
    const run = spawnSync(process.execPath, [executable, '--version'], { encoding: 'utf8', timeout: 10_000, cwd: local });
    assert.ifError(run.error);
    assert.equal(run.status, 0);
    assert.equal(run.stdout, version + '\n');
    assert.equal(run.stderr, '');
    original.producer.guardianVersion = version;
    assert.throws(() => validateManifest(original), { code: error });
  }
});
