import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';

const mode = process.env.GUARDIAN_R1_FAULT;
const { lstat, rename } = fs;
const destination = resolve('recovery/trial/export');
const evidence = resolve('operator-evidence.json');
const id = ({ dev, ino, birthtimeNs }) => [dev, ino, birthtimeNs].map(String).join('/');
let injected = false;
let exposed = process.env.GUARDIAN_R1_OBSERVATION === '1';

fs.rename = async (before, after) => {
  await rename(before, after);
  if (basename(before) !== '.preparing' || after !== destination) return;
  exposed = true;
  const snapshot = await lstat(after, { bigint: true });
  const reservation = await lstat(dirname(after), { bigint: true });
  const lease = await lstat(resolve('store/.lock'), { bigint: true });
  await fs.writeFile(evidence, JSON.stringify({
    destination: id(snapshot), reservation: id(reservation), lease: id(lease),
  }), { flag: 'wx' });
  if (mode === 'missing') await rename(after, join(dirname(after), 'displaced'));
  if (mode === 'substituted') {
    const displaced = join(dirname(after), 'displaced');
    await rename(after, displaced);
    await fs.cp(displaced, after, { recursive: true, errorOnExist: true, force: false });
  }
  if (mode === 'corrupt') {
    await fs.appendFile(join(after, 'firestore_export', 'firestore_export.overall_export_metadata'), 'fault');
  }
  if (mode === 'ownership') await fs.writeFile(resolve('store/.lock/observer-note'), 'synthetic unknown entry');
};
fs.lstat = async (path, ...rest) => {
  if (exposed && path === destination && (!injected || mode === 'persistent') &&
      ['transient', 'persistent', 'ownership'].includes(mode)) {
    injected = true;
    throw Object.assign(new Error('synthetic observation fault'), { code: 'EIO' });
  }
  return lstat(path, ...rest);
};
syncBuiltinESMExports();
