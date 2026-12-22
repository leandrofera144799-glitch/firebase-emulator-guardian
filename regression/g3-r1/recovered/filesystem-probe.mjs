import { lstat, mkdir, mkdtemp, open, rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const parent = process.argv[2];
if (!parent) throw new Error('Usage: node filesystem-probe.mjs <existing-disposable-parent>');
const root = await mkdtemp(join(resolve(parent), 'guardian-fs-probe-'));
const results = [];
async function check(operation, run) {
  try {
    await run();
    results.push({ operation, status: 'PASS' });
  } catch (error) {
    results.push({ operation, status: 'FAIL', code: error.code ?? error.name });
  }
}

try {
  const from = join(root, 'stage');
  const to = join(root, 'generation');
  await mkdir(from);
  await check('file-sync', async () => {
    const handle = await open(join(from, 'probe.txt'), 'wx');
    try {
      await handle.writeFile('temporary local durability probe\n');
      await handle.sync();
    } finally {
      await handle.close();
    }
  });
  await check('same-parent-rename', async () => {
    await rename(from, to);
    if (!(await lstat(to)).isDirectory()) throw new Error('Expected a directory');
  });
  let directory;
  try {
    await check('directory-open', async () => { directory = await open(to, 'r'); });
    if (directory) await check('directory-sync', () => directory.sync());
    else results.push({ operation: 'directory-sync', status: 'NOT_RUN' });
  } finally {
    if (directory) await directory.close();
  }
} finally {
  await rm(root, { recursive: true });
}
console.log(JSON.stringify({
  platform: process.platform, node: process.versions.node, libuv: process.versions.uv,
  results, powerLoss: 'NOT_RUN',
}, null, 2));
