import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, lstat, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const cli = file('../../dist/cli/bin.js');
const fixture = file('../../examples/synthetic/setup.mjs');
const preload = new URL('./lease-faults.mjs', import.meta.url).href;
const id = ({ dev, ino, birthtimeNs }) => [dev, ino, birthtimeNs].map(String).join('/');
const identity = async (path) => id(await lstat(path, { bigint: true }));

function child(cwd, args, flags = {}) {
  const run = spawnSync(process.execPath, args, { cwd, env: { ...process.env, ...flags },
    encoding: 'utf8', timeout: 15_000 });
  assert.ifError(run.error);
  assert.equal(run.signal, null);
  return run;
}

function guardian(cwd, args, mode) {
  const run = child(cwd, [...(mode ? ['--import', preload] : []), cli, ...args, '--config=guardian.json', '--json'],
    mode ? { GUARDIAN_R1_FAULT: mode } : {});
  assert.equal(run.stderr, '');
  const output = JSON.parse(run.stdout);
  assert.equal(output.exitCode, run.status);
  return output;
}

for (const [name, assessment] of [
  ['transient', 'intact'], ['persistent', 'ambiguous'], ['missing', 'absent'],
  ['substituted', 'substituted'], ['corrupt', 'corrupt'], ['ownership', 'ambiguous'],
]) {
  test('LR-' + name + ': ' + assessment, async (t) => {
    const setup = child(undefined, [fixture]);
    assert.equal(setup.status, 0, setup.stderr);
    const root = setup.stdout.trim();
    t.after(() => rm(root, { recursive: true, force: true }));
    const backup = guardian(root, ['backup', '--project=demo-guardian', '--source=exports/completed',
      '--java=25', '--confirm-complete-quiescent']);
    assert.equal(backup.exitCode, process.platform === 'win32' ? 6 : 0);
    assert.equal(backup.result.publication, 'published');
    const snapshotId = backup.result.snapshotId;
    const snapshot = '--snapshot=' + snapshotId;
    const store = join(root, 'store');
    const reservation = join(root, 'recovery', 'trial');
    const target = join(reservation, 'export');
    const lock = join(store, '.lock');
    const generation = join(store, 'snapshots', snapshotId);
    const manifest = await readFile(join(generation, 'manifest.json'));
    const originalPayload = await readFile(join(generation, 'export', 'firestore_export',
      'firestore_export.overall_export_metadata'));
    const leaseBefore = new Set(await readdir(store));
    assert.ok(!leaseBefore.has('.lock'));

    const restored = guardian(root, ['restore', snapshot, '--destination=recovery/trial', '--confirm-disposable'], name);
    assert.equal(restored.exitCode, 6);
    assert.equal(restored.result.status, 'inspection-required');
    assert.equal(restored.result.lock, 'retained');
    assert.equal(restored.result.preparation, 'unknown');
    assert.equal(restored.result.issues[0].step, 'confirm-exposure');
    assert.equal(guardian(root, ['verify', snapshot]).exitCode, 4);
    assert.equal(guardian(root, ['restore', snapshot, '--destination=recovery/other', '--confirm-disposable']).exitCode, 4);
    assert.deepEqual(await readdir(join(root, 'recovery')), ['trial']);

    // Only the isolated fixture has a trusted contemporaneous identity record.
    const observed = JSON.parse(await readFile(join(root, 'operator-evidence.json'), 'utf8'));
    assert.equal(await identity(reservation), observed.reservation);
    assert.equal(await identity(lock), observed.lease);
    const leaseEntries = await readdir(lock);
    const owner = await readFile(join(lock, 'owner'));
    let classification;
    if (leaseEntries.length !== 1) {
      classification = 'ambiguous';
      assert.equal(await readFile(join(lock, 'observer-note'), 'utf8'), 'synthetic unknown entry');
    } else if (name === 'persistent') {
      const independent = child(root, ['--import', preload, '--input-type=module', '--eval',
        "import {lstat} from 'node:fs/promises'; import {resolve} from 'node:path'; " +
        "try { await lstat(resolve('recovery/trial/export')); process.exitCode = 1; } catch (e) { process.exitCode = e.code === 'EIO' ? 6 : 2; }"],
      { GUARDIAN_R1_FAULT: name, GUARDIAN_R1_OBSERVATION: '1' });
      assert.equal(independent.status, 6);
      classification = 'ambiguous';
    } else {
      let current;
      try { current = await identity(target); }
      catch (error) { assert.equal(error.code, 'ENOENT'); }
      if (current === undefined) classification = 'absent';
      else if (current !== observed.destination) classification = 'substituted';
      else {
        // The trusted manifest and suspect bytes meet only in a fresh fixture store.
        const review = join(root, 'review');
        const reviewed = join(review, 'store', 'snapshots', snapshotId);
        await mkdir(reviewed, { mode: 0o700, recursive: true });
        await cp(target, join(reviewed, 'export'), { recursive: true, force: false, errorOnExist: true });
        await writeFile(join(reviewed, 'manifest.json'), manifest, { flag: 'wx' });
        await cp(join(root, 'guardian.json'), join(review, 'guardian.json'), { force: false, errorOnExist: true });
        const verdict = guardian(review, ['verify', snapshot]);
        if (verdict.exitCode === 0) classification = 'intact';
        else {
          assert.equal(verdict.diagnostic.code, 'INVENTORY_MISMATCH');
          classification = 'corrupt';
        }
      }
    }
    assert.equal(classification, assessment);
    assert.deepEqual(await readFile(join(lock, 'owner')), owner);
    if (classification === 'intact') {
      // Emulate an expressly approved manual move only in this quiescent synthetic sandbox.
      const audit = join(root, 'preserved');
      await mkdir(audit, { mode: 0o700 });
      assert.equal(await identity(lock), observed.lease);
      assert.deepEqual(await readdir(lock), ['owner']);
      await rename(lock, join(audit, 'lease'));
      assert.deepEqual(await readFile(join(audit, 'lease', 'owner')), owner);
      assert.equal(guardian(root, ['doctor']).result.store.lock, 'absent');
      assert.equal(guardian(root, ['verify', snapshot]).exitCode, 0);
      assert.equal(guardian(root, ['list']).result.snapshots.length, 1);
    } else {
      assert.equal(guardian(root, ['verify', snapshot]).exitCode, 4);
    }
    assert.ok((await readdir(dirname(reservation))).includes('trial'));
    assert.deepEqual(await readFile(join(generation, 'manifest.json')), manifest);
    assert.deepEqual(await readFile(join(generation, 'export', 'firestore_export',
      'firestore_export.overall_export_metadata')), originalPayload);
  });
}
