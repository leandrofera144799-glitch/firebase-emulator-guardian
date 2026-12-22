import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { sep } from 'node:path';

const counts = {};
const payload = { read: 0, write: 0 };
for (const operation of ['lstat', 'realpath', 'open', 'opendir', 'rename', 'mkdir', 'rmdir', 'unlink']) {
  const original = fs[operation];
  counts[operation] = 0;
  fs[operation] = (...args) => {
    counts[operation]++;
    return original(...args);
  };
}
const open = fs.open;
fs.open = async (path, ...options) => {
  const handle = await open(path, ...options);
  if (String(path).split(sep).includes('firestore_export')) {
    for (const operation of ['read', 'write']) {
      const original = handle[operation].bind(handle);
      handle[operation] = async (...args) => {
        const result = await original(...args);
        payload[operation] += operation === 'read' ? result.bytesRead : result.bytesWritten;
        return result;
      };
    }
  }
  return handle;
};
syncBuiltinESMExports();
process.on('exit', () => process.stderr.write(JSON.stringify({
  maxRssKiB: process.resourceUsage().maxRSS, counts, payload,
}) + '\n'));
