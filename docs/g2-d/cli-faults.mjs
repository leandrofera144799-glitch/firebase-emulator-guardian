// Loaded explicitly by the subprocess tests. The CLI itself has no fault options.
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { basename, dirname } from 'node:path';
import { setTimeout } from 'node:timers/promises';

const scenario = process.env.GUARDIAN_TEST_SCENARIO;
const fault = (code) => Object.assign(new Error('synthetic private fault detail'), { code });

async function signal(name) {
  process.kill(process.pid, name);
  await setTimeout(25);
}

const { rename, opendir, unlink, open } = fs;
fs.rename = async (before, after) => {
  const restoring = basename(before) === '.preparing' && basename(after) === 'export';
  const publishing = basename(dirname(after)) === 'snapshots';
  if (scenario === 'restore-exdev' && restoring) throw fault('EXDEV');
  if (scenario === 'publish-exdev' && publishing) throw fault('EXDEV');
  const result = await rename(before, after);
  if (scenario === 'publish-unknown' && publishing) throw fault('EIO');
  if (scenario === 'restore-unknown' && restoring) throw fault('EIO');
  if (scenario === 'publish-sigterm' && publishing) await signal('SIGTERM');
  return result;
};

fs.opendir = async (path, ...args) => {
  if (scenario === 'publish-sigint' && basename(path) === 'snapshots') await signal('SIGINT');
  if (scenario === 'list-change' && basename(path) === 'snapshots') {
    const wanted = (await fs.readdir(path))[0];
    await fs.mkdir(dirname(path) + '/detached', { mode: 0o700 });
    await rename(path + '/' + wanted, dirname(path) + '/detached/' + wanted);
  }
  if (scenario === 'publish-post-sync' && basename(path) === 'snapshots') {
    // Install the fault after the last read-only vacancy scan, before directory sync.
    fs.open = async (target, ...options) => {
      if (target === path) throw fault('EIO');
      return open(target, ...options);
    };
    syncBuiltinESMExports();
  }
  return opendir(path, ...args);
};

fs.open = async (path, ...args) => {
  const normalized = String(path);
  if (normalized.includes('/.preparing/') && basename(normalized) === 'payload.bin') {
    if (scenario === 'restore-eacces') throw fault('EACCES');
    if (scenario === 'restore-sigterm') await signal('SIGTERM');
    if (scenario === 'restore-sigint-after-copy' && typeof args[0] === 'number') await signal('SIGINT');
    if (scenario === 'restore-copy-corrupt' && args[0] === 'wx') {
      const handle = await open(path, ...args);
      const write = handle.write.bind(handle);
      handle.write = (buffer, ...writeArgs) => write(Buffer.alloc(buffer.length), ...writeArgs);
      return handle;
    }
    if (scenario === 'restore-mutate-source' && args[0] === 'wx') {
      const store = process.cwd() + '/store/snapshots';
      const [id] = await fs.readdir(store);
      await fs.appendFile(store + '/' + id + '/export/firestore_export/payload.bin', 'mutation');
    }
  }
  return open(path, ...args);
};

fs.unlink = (path) => {
  if (scenario === 'release-eacces' && basename(path) === 'owner') throw fault('EACCES');
  return unlink(path);
};
syncBuiltinESMExports();
