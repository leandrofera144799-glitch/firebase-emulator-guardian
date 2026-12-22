import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const parent = process.argv[2];
if (!parent) throw new Error('Usage: node esm-probe.mjs <existing-disposable-parent>');
const root = await mkdtemp(join(resolve(parent), 'guardian-esm-probe-'));
try {
  const localPath = join(root, 'preload #% Ω.mjs');
  await writeFile(localPath, 'globalThis.guardianPreloadMarker = true;\n');
  const rawWindowsPath = process.platform === 'win32' ? localPath : String.raw`C:\guardian\preload.mjs`;
  const execute = (preload) => {
    const result = spawnSync(process.execPath, ['--import', preload, '-e',
      'process.exitCode = globalThis.guardianPreloadMarker === true ? 0 : 8'], { encoding: 'utf8', cwd: root });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  };
  const raw = execute(rawWindowsPath);
  assert.notEqual(raw.status, 0);
  assert.match(raw.stderr, /ERR_UNSUPPORTED_ESM_URL_SCHEME/);
  const uri = execute(pathToFileURL(localPath).href);
  assert.equal(uri.status, 0);
  assert.equal(uri.stderr, '');
  console.log(JSON.stringify({
    platform: process.platform, rawWindowsPath: process.platform === 'win32' ? 'native' : 'synthetic-drive-letter',
    raw: { exit: raw.status, diagnostic: 'ERR_UNSUPPORTED_ESM_URL_SCHEME' },
    fileUrl: { exit: uri.status, moduleMarker: true },
  }, null, 2));
} finally {
  await rm(root, { recursive: true });
}
