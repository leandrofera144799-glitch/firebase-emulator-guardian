import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { basename, dirname, join } from 'node:path';

const scenario = process.env.GUARDIAN_G3_TEST_SCENARIO;
const fault = () => Object.assign(new Error('synthetic private detail'), { code: 'EIO' });
const { rename, open, unlink } = fs;
let injected = false;

fs.rename = async (before, after) => {
  await rename(before, after);
  if (basename(before) !== '.preparing' || basename(after) !== 'export') return;
  if (scenario === 'exposure-missing') await rename(after, join(dirname(after), 'displaced'));
  if (scenario === 'exposure-content') await fs.appendFile(join(after, 'firestore_export', 'data'), 'change');
  if (scenario === 'exposure-extra') await fs.writeFile(join(dirname(after), 'marker'), 'preserve');
};

fs.open = async (path, ...options) => {
  const handle = await open(path, ...options);
  if (options[0] !== 'wx' || basename(path) !== 'data' || basename(dirname(dirname(path))) !== '.preparing') {
    return handle;
  }
  if (scenario === 'sync-failed') {
    const sync = handle.sync.bind(handle);
    handle.sync = async () => {
      if (injected) return sync();
      injected = true;
      throw fault();
    };
  }
  if (scenario === 'pending-interruption') {
    handle.sync = async () => { process.kill(process.pid, 'SIGKILL'); };
  }
  return handle;
};

fs.unlink = async (path) => {
  if (scenario === 'release-failed' && basename(path) === 'owner') throw fault();
  return unlink(path);
};

syncBuiltinESMExports();
