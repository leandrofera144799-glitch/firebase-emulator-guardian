import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { sha, stableId } from './fixture.mjs';

const root = process.env.AUDIT_FIXTURE;
const mode = process.env.AUDIT_FAULT;
assert.equal(process.cwd(), root);
assert.match(root, /[/\\]g3e-fixture-[A-Za-z0-9]+$/);
const reservation = join(root, 'recovery', 'trial');
const target = join(reservation, 'export');
const lease = join(root, 'store', '.lock');
const { rename, rmdir, lstat, open, mkdir } = fs;
const stage = join(reservation, '.preparing');
let attempted = false;
let exposed = false;
let injected = false;
let reservationCreated = false;
const ioFault = () => Object.assign(new Error('synthetic audit I/O'), { code: 'EIO' });

fs.rename = async (from, to) => {
  if (from !== join(reservation, '.preparing') || to !== target) return rename(from, to);
  attempted = true;
  if (['before-rename', 'uncertain-before-effect'].includes(mode)) throw ioFault();
  await rename(from, to);
  exposed = true;
  await fs.writeFile(join(root, 'event.json'), JSON.stringify({
    reservation: await stableId(reservation),
    target: await stableId(target),
    lease: await stableId(lease),
    ownerId: await stableId(join(lease, 'owner')),
    ownerDigest: sha(await fs.readFile(join(lease, 'owner'))),
  }), { flag: 'wx' });
  if (mode === 'cancel-after') process.emit('SIGTERM');
  if (mode === 'lost-rename-ack') throw ioFault();
  if (mode === 'killed-after-rename') process.kill(process.pid, 'SIGKILL');
  if (mode === 'wait-after-rename') {
    for (let i = 0; i < 400; i++) {
      try {
        await fs.access(join(root, 'continue'));
        return;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await setTimeout(20);
    }
    throw ioFault();
  }
};
if (mode === 'cancel-before') {
  fs.open = async (path, ...args) => {
    const handle = await open(path, ...args);
    if (!injected && typeof path === 'string' && path.startsWith(stage + '/')) {
      injected = true;
      process.emit('SIGTERM');
    }
    return handle;
  };
}
if (mode === 'reservation-observation') {
  fs.mkdir = async (path, ...args) => {
    const result = await mkdir(path, ...args);
    if (path === reservation) reservationCreated = true;
    return result;
  };
}
const divergences = {
  'file-mtime': [join(target, 'firestore_export', 'chunks', 'part-0.dat'), 'mtimeNs'],
  'file-identity': [join(target, 'firestore_export', 'chunks', 'part-0.dat'), 'ino'],
  'export-identity': [target, 'ino'],
  'reservation-identity': [reservation, 'ino'],
};
fs.lstat = async (path, ...args) => {
  if (attempted && mode === 'uncertain-before-effect' && path === stage) throw ioFault();
  if (reservationCreated && !injected && path === reservation) {
    injected = true;
    throw ioFault();
  }
  const seen = await lstat(path, ...args);
  const divergence = divergences[mode];
  if (!exposed || !divergence || path !== divergence[0]) return seen;
  const attribute = divergence[1];
  assert.equal(typeof seen[attribute], 'bigint');
  // Falha sintética de observação. Os objetos e bytes no disco permanecem iguais.
  seen[attribute] += 1n;
  return seen;
};
if (mode === 'release-io') {
  fs.rmdir = async (path, ...args) => {
    if (path === lease) throw ioFault();
    return rmdir(path, ...args);
  };
}
if (mode === 'output-lost') {
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = (data, ...args) => {
    if (!String(data).includes('"prepared"')) return write(data, ...args);
    const callback = args.find((argument) => typeof argument === 'function');
    assert.ok(callback);
    queueMicrotask(() => callback(Object.assign(new Error('synthetic closed receiver'), { code: 'EPIPE' })));
    return false;
  };
}
syncBuiltinESMExports();
