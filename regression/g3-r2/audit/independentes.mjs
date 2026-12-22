import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, lstat, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { config, content, createFixture, inventory, payload, sha, stableId } from './fixture.mjs';

const exists = (path) => lstat(path).then(() => true, (error) => {
  if (error.code !== 'ENOENT') throw error;
  return false;
});

function retained(out) {
  assert.equal(out.exitCode, 6);
  assert.equal(out.diagnostic.code, 'IO_FAILED');
  assert.equal(out.result.status, 'inspection-required');
  assert.equal(out.result.preparation, 'unknown');
  assert.equal(out.result.lock, 'retained');
}

async function canInspect(f, { controlledQuiescence, record }) {
  if (!controlledQuiescence) return 'active-or-unaccounted';
  if (!record) return 'missing-operation-evidence';
  const lease = f.at('store', '.lock');
  if (!(await exists(lease)) || await stableId(lease) !== record.lease) return 'lease-identity';
  if ((await readdir(lease)).join() !== 'owner') return 'lease-layout';
  const owner = join(lease, 'owner');
  const ownerStat = await lstat(owner);
  if (!ownerStat.isFile() || ownerStat.nlink !== 1 || await stableId(owner) !== record.ownerId) return 'owner-identity';
  const ownerBytes = await readFile(owner);
  if (ownerBytes.length !== 33 || !/^[a-f0-9]{32}\n$/.test(ownerBytes.toString('latin1'))) return 'owner-syntax';
  if (sha(ownerBytes) !== record.ownerDigest) return 'owner-content';
  const reservation = f.at('recovery', 'trial');
  if (!(await exists(reservation)) || await stableId(reservation) !== record.reservation) return 'reservation-identity';
  const target = join(reservation, 'export');
  if (!(await exists(target))) return 'absent';
  if (await stableId(target) !== record.target) return 'substituted';
  if ((await readdir(reservation)).join() !== 'export') return 'reservation-layout';
  const holding = f.at('held', 'lease-evidence');
  if (await exists(holding)) return 'quarantine-collision';

  // Fora do store de origem, em fixture recém-criada, após inspeção sem links.
  const view = await inventory(target);
  const scratch = f.at('inspection');
  const scratchGen = join(scratch, 'store', 'snapshots', f.id);
  await mkdir(scratchGen, { recursive: true, mode: 0o700 });
  const manifest = await readFile(join(f.generation, 'manifest.json'));
  await writeFile(join(scratchGen, 'manifest.json'), manifest, { flag: 'wx' });
  await writeFile(join(scratch, 'guardian.json'), JSON.stringify(config), { flag: 'wx' });
  await writeFile(join(scratch, 'firebase.json'), '{}', { flag: 'wx' });
  await cp(target, join(scratchGen, 'export'), { recursive: true, force: false, errorOnExist: true });
  assert.deepEqual(await inventory(target), view);
  assert.deepEqual(content(await inventory(join(scratchGen, 'export'))), content(view));
  const verified = f.run(['verify', f.snapshot], undefined, scratch);
  if (verified.exitCode !== 0) {
    assert.equal(verified.diagnostic.code, 'INVENTORY_MISMATCH');
    return 'corrupt';
  }
  assert.deepEqual(content(view), f.expected);
  const entries = JSON.parse(manifest).files;
  for (const entry of entries) assert.equal(view[entry.path].sha, entry.sha256);
  return 'intact';
}

async function event(f) {
  return JSON.parse(await readFile(f.at('event.json'), 'utf8'));
}

test('I01 copy independent byte and inventory equality; repeat never replaces it', async (t) => {
  const f = await createFixture(t);
  const first = f.restore();
  assert.equal(first.exitCode, 0);
  assert.equal(first.result.status, 'prepared');
  assert.equal(first.result.lock, 'released');
  assert.equal(first.result.nativeRecovery, 'not-qualified');
  const target = f.at('recovery', 'trial', 'export');
  const before = await inventory(target);
  assert.deepEqual(content(before), f.expected);
  assert.equal(f.restore().exitCode, 6);
  assert.deepEqual(await inventory(target), before);
  assert.equal(f.verify().exitCode, 0);
  await f.preserve();
});

test('I02 rename rejection before effect: owned cleanup and confirmed release', async (t) => {
  const f = await createFixture(t);
  const out = f.restore('before-rename');
  assert.equal(out.exitCode, 6);
  assert.equal(out.result.preparation, 'not-prepared');
  assert.equal(out.result.lock, 'released');
  assert.equal(await exists(f.at('recovery', 'trial')), false);
  assert.equal(await exists(f.at('event.json')), false);
  assert.equal(f.verify().exitCode, 0);
  await f.preserve();
});

test('I03 lost rename acknowledgement: hold copy and lease, block new operations', async (t) => {
  const f = await createFixture(t);
  retained(f.restore('lost-rename-ack'));
  const lease = await stableId(f.at('store', '.lock'));
  const before = await inventory(f.at('recovery', 'trial', 'export'));
  assert.equal(f.verify().exitCode, 4);
  assert.equal(f.run(['list']).exitCode, 4);
  assert.equal(f.run(f.backupArgs).exitCode, 4);
  assert.equal(f.restore(undefined, 'other').exitCode, 4);
  assert.equal(await exists(f.at('recovery', 'other')), false);
  assert.equal(await stableId(f.at('store', '.lock')), lease);
  assert.deepEqual(await inventory(f.at('recovery', 'trial', 'export')), before);
  assert.deepEqual(content(before), f.expected);
  await f.preserve();
});

test('I04 empty lease after failed release is uncertain and copy remains prepared', async (t) => {
  const f = await createFixture(t);
  const out = f.restore('release-io');
  assert.equal(out.exitCode, 4);
  assert.equal(out.result.preparation, 'prepared');
  assert.equal(out.result.lock, 'unconfirmed');
  assert.deepEqual(await readdir(f.at('store', '.lock')), []);
  assert.equal(f.verify().exitCode, 4);
  assert.deepEqual(content(await inventory(f.at('recovery', 'trial', 'export'))), f.expected);
  await f.preserve();
});

test('I05 missing output after prepared result preserves copy and released lease', async (t) => {
  const f = await createFixture(t);
  const raw = f.restore('output-lost');
  assert.equal(raw.status, 6);
  assert.equal(raw.signal, null);
  assert.equal(raw.stdout, '');
  assert.match(raw.stderr, /IO_FAILED/);
  assert.equal(f.run(['doctor']).result.store.lock, 'absent');
  assert.equal(f.restore().exitCode, 6);
  assert.deepEqual(content(await inventory(f.at('recovery', 'trial', 'export'))), f.expected);
  await f.preserve();
});

test('I06 abrupt termination after exposure: no response and later operations blocked', async (t) => {
  const f = await createFixture(t);
  const raw = f.restore('killed-after-rename');
  assert.equal(raw.signal, 'SIGKILL');
  assert.equal(raw.stdout, '');
  assert.equal((await event(f)).lease, await stableId(f.at('store', '.lock')));
  assert.equal(f.restore(undefined, 'other').exitCode, 4);
  assert.deepEqual(content(await inventory(f.at('recovery', 'trial', 'export'))), f.expected);
  await f.preserve();
});

test('I07 live writer at barrier blocks intervention and competing restore', async (t) => {
  const f = await createFixture(t);
  const { nodeArgs, options } = f.command(f.restoreArgs(), 'wait-after-rename');
  const child = spawn(process.execPath, nodeArgs, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => { if (child.exitCode === null && child.signalCode === null) child.kill(); });
  const done = once(child, 'close');
  const out = [];
  const err = [];
  child.stdout.on('data', (chunk) => out.push(chunk));
  child.stderr.on('data', (chunk) => err.push(chunk));
  for (let tries = 0; tries < 200 && !(await exists(f.at('event.json'))); tries++) await setTimeout(20);
  const record = await event(f);
  assert.equal(await canInspect(f, { controlledQuiescence: false, record }), 'active-or-unaccounted');
  assert.equal(f.restore(undefined, 'other').exitCode, 4);
  assert.equal(await stableId(f.at('store', '.lock')), record.lease);
  assert.equal(await exists(f.at('recovery', 'other')), false);
  await f.put('continue', '');
  assert.deepEqual(await done, [0, null]);
  assert.equal(Buffer.concat(err).length, 0);
  assert.equal(JSON.parse(Buffer.concat(out)).result.lock, 'released');
  assert.equal(f.verify().exitCode, 0);
  await f.preserve();
});

test('I08 known identities and scratch verification allow only a fixture quarantine', async (t) => {
  const f = await createFixture(t);
  retained(f.restore('lost-rename-ack'));
  const record = await event(f);
  // Todos os escritores são filhos síncronos encerrados. A fixture privada
  // não tem supervisores, agendamentos ou hosts consumidores.
  const lease = f.at('store', '.lock');
  const target = f.at('recovery', 'trial', 'export');
  const held = f.at('held', 'lease-evidence');
  const owner = sha(await readFile(join(lease, 'owner')));
  assert.equal(await canInspect(f, { controlledQuiescence: true, record }), 'intact');
  assert.equal(await stableId(lease), record.lease);
  assert.equal(await stableId(target), record.target);
  assert.equal(await stableId(f.at('recovery', 'trial')), record.reservation);
  assert.deepEqual(content(await inventory(target)), f.expected);
  assert.deepEqual(await readdir(lease), ['owner']);
  assert.equal(sha(await readFile(join(lease, 'owner'))), record.ownerDigest);
  assert.equal(await stableId(join(lease, 'owner')), record.ownerId);
  assert.equal((await lstat(lease)).dev, (await lstat(f.at('held'))).dev);
  assert.equal(await exists(held), false);
  await rename(lease, held);
  assert.equal(await stableId(held), record.lease);
  assert.equal(sha(await readFile(join(held, 'owner'))), owner);
  assert.equal(f.run(['doctor']).result.store.lock, 'absent');
  assert.equal(f.verify().exitCode, 0);
  assert.deepEqual(f.run(['list']).result.snapshots.map((row) => row.snapshotId), [f.id]);
  assert.deepEqual((await readdir(f.at('recovery'))).sort(), ['third-party.txt', 'trial']);
  await f.preserve();
});

const negative = [
  ['I09', 'missing-operation-evidence', async () => {}],
  ['I10', 'absent', async (f) => rename(f.at('recovery', 'trial', 'export'), f.at('held', 'original'))],
  ['I11', 'substituted', async (f) => {
    const old = f.at('held', 'original');
    const dest = f.at('recovery', 'trial', 'export');
    await rename(dest, old);
    await cp(old, dest, { recursive: true, errorOnExist: true, force: false });
    assert.deepEqual(content(await inventory(dest)), f.expected);
  }],
  ['I12', 'corrupt', async (f) => {
    const file = f.at('recovery', 'trial', 'export', payload);
    const bytes = await readFile(file);
    bytes[0] ^= 1;
    await writeFile(file, bytes);
  }],
  ['I13', 'lease-layout', async (f) => f.put('store/.lock/third-party.txt', 'keep')],
  ['I14', 'quarantine-collision', async (f) => f.put('held/lease-evidence', 'keep')],
  ['I15', 'reservation-layout', async (f) => f.put('recovery/trial/third-party.txt', 'keep')],
  ['I16', 'reservation-identity', async (f) => {
    await rename(f.at('recovery', 'trial'), f.at('held', 'original-reservation'));
    await mkdir(f.at('recovery', 'trial'));
  }],
  ['I17', 'lease-identity', async (f) => {
    const held = f.at('held', 'prior-lease');
    const lease = f.at('store', '.lock');
    await rename(lease, held);
    await cp(held, lease, { recursive: true, errorOnExist: true, force: false });
  }],
];

for (const [id, expected, prepare] of negative) {
  test(id + ' operator stops on ' + expected + ' and preserves all observations', async (t) => {
    const f = await createFixture(t);
    retained(f.restore('lost-rename-ack'));
    const record = expected === 'missing-operation-evidence' ? null : await event(f);
    await prepare(f);
    const paths = ['recovery', 'held', 'store'];
    const before = await Promise.all(paths.map((path) => inventory(f.at(path))));
    assert.equal(await canInspect(f, { controlledQuiescence: true, record }), expected);
    assert.equal(f.restore(undefined, 'other').exitCode, 4);
    assert.deepEqual(await Promise.all(paths.map((path) => inventory(f.at(path)))), before);
    await f.preserve();
  });
}

test('I18 failed rename plus failed reconciliation retains pre-exposure staging', async (t) => {
  const f = await createFixture(t);
  retained(f.restore('uncertain-before-effect'));
  const stage = f.at('recovery', 'trial', '.preparing');
  assert.equal(await exists(f.at('recovery', 'trial', 'export')), false);
  const before = await inventory(stage);
  assert.deepEqual(content(before), f.expected);
  assert.equal(f.restore(undefined, 'other').exitCode, 4);
  assert.deepEqual(await inventory(stage), before);
  await f.preserve();
});

test('I19 cancellation handler before exposure cleans owned staging', async (t) => {
  const f = await createFixture(t);
  const out = f.restore('cancel-before');
  assert.equal(out.exitCode, 130);
  assert.equal(out.diagnostic.code, 'CANCELLED');
  assert.equal(out.result.preparation, 'not-prepared');
  assert.equal(out.result.lock, 'released');
  assert.equal(await exists(f.at('recovery', 'trial')), false);
  assert.equal(f.verify().exitCode, 0);
  await f.preserve();
});

test('I20 cancellation handler after exposure completes confirmation and releases', async (t) => {
  const f = await createFixture(t);
  const out = f.restore('cancel-after');
  assert.equal(out.exitCode, 0);
  assert.equal(out.result.preparation, 'prepared');
  assert.equal(out.result.lock, 'released');
  assert.deepEqual(content(await inventory(f.at('recovery', 'trial', 'export'))), f.expected);
  await f.preserve();
});

for (const [i, mode] of ['file-mtime', 'file-identity', 'export-identity', 'reservation-identity'].entries()) {
  test('I' + (21 + i) + ' contradictory post-rename observation: ' + mode, async (t) => {
    const f = await createFixture(t);
    const out = f.restore(mode);
    retained(out);
    assert.deepEqual(out.result.issues[0], {
      step: 'confirm-exposure', code: 'UNSAFE_FILESYSTEM_ENTRY', exitCode: 2,
    });
    const record = await event(f);
    assert.equal(await stableId(f.at('store', '.lock')), record.lease);
    assert.deepEqual(content(await inventory(f.at('recovery', 'trial', 'export'))), f.expected);
    assert.equal(f.verify().exitCode, 4);
    await f.preserve();
  });
}

test('I25 reservation mkdir succeeded before failed observation: retain name, release lease', async (t) => {
  const f = await createFixture(t);
  const out = f.restore('reservation-observation');
  assert.equal(out.exitCode, 6);
  assert.equal(out.result.preparation, 'not-prepared');
  assert.equal(out.result.lock, 'released');
  const reservation = f.at('recovery', 'trial');
  const id = await stableId(reservation);
  assert.deepEqual(await readdir(reservation), []);
  assert.equal(f.restore().exitCode, 6);
  assert.equal(f.restore(undefined, 'other').exitCode, 0);
  assert.equal(await stableId(reservation), id);
  assert.deepEqual(await readdir(reservation), []);
  await f.preserve();
});

for (const [id, expected, make] of [
  ['I26', 'owner-content', (bytes) => (bytes[0] === 48 ? '1' : '0') + bytes.toString().slice(1)],
  ['I27', 'owner-syntax', () => 'malformed'],
]) {
  test(id + ' refuses a lease whose owner record has changed: ' + expected, async (t) => {
    const f = await createFixture(t);
    retained(f.restore('lost-rename-ack'));
    const record = await event(f);
    const owner = f.at('store', '.lock', 'owner');
    await writeFile(owner, make(await readFile(owner)));
    const before = await inventory(f.at('store', '.lock'));
    assert.equal(await canInspect(f, { controlledQuiescence: true, record }), expected);
    assert.equal(f.verify().exitCode, 4);
    assert.deepEqual(await inventory(f.at('store', '.lock')), before);
    await f.preserve();
  });
}
