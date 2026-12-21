import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const dist = new URL('../dist/', import.meta.url);
const bin = fileURLToPath(new URL('cli/bin.js', dist));
const fixture = fileURLToPath(new URL('./fixtures/closed-pipe.py', import.meta.url));
const posixPipe = process.platform === 'win32' || spawnSync('python3', ['--version'], { timeout: 3000 }).status !== 0
  ? 'Requires POSIX and Python 3'
  : false;
const ioDiagnostic = 'IO_FAILED: A local filesystem operation failed.\n';

function runWithClosedPipe(mode, argument) {
  const result = spawnSync('python3', [fixture, mode, process.execPath, bin, argument], {
    encoding: 'utf8', timeout: 8000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  return JSON.parse(result.stdout);
}

test('F-02 closed stdout emits a single redacted I/O error on POSIX', { skip: posixPipe }, () => {
  for (const argument of ['--help', '--version']) {
    assert.deepEqual(runWithClosedPipe('stdout', argument), { code: 6, stdout: '', stderr: ioDiagnostic });
  }
});

test('F-02 closed stderr has no effect until the executable writes there on POSIX', { skip: posixPipe }, () => {
  const help = runWithClosedPipe('stderr', '--help');
  assert.equal(help.code, 0);
  assert.match(help.stdout, /Usage: firebase-emulator-guardian/);
  assert.equal(help.stderr, '');
  assert.deepEqual(runWithClosedPipe('stderr', '--invalid'), { code: 6, stdout: '', stderr: '' });
});

test('F-02 both output pipes closed terminate on POSIX', { skip: posixPipe }, () => {
  for (const argument of ['--help', '--invalid']) {
    assert.deepEqual(runWithClosedPipe('both', argument), { code: 6, stdout: '', stderr: '' });
  }
});

test('F-02 unexpected synchronous failure in the executable is redacted', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'guardian-r2-bin-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await cp(dist, join(root, 'dist'), { recursive: true });
  await writeFile(join(root, 'package.json'), '{"type":"module","version":"synthetic invalid version"}');
  const result = spawnSync(process.execPath, [join(root, 'dist', 'cli', 'bin.js'), '--version'], {
    encoding: 'utf8', timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 6);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'INTERNAL_ERROR: Guardian encountered an unexpected error.\n');
});
