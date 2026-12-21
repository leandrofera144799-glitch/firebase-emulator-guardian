import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { EXIT, GuardianError } from '../dist/domain/errors.js';
import { parseArguments } from '../dist/cli/arguments.js';
import { runCli } from '../dist/cli/run.js';

const packageFile = new URL('../package.json', import.meta.url);
const metadata = JSON.parse(readFileSync(packageFile, 'utf8'));
const bin = fileURLToPath(new URL(metadata.bin[metadata.name], packageFile));
const invoke = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8' });

test('the configured executable prints help on stdout', () => {
  for (const args of [[], ['help'], ['-h'], ['--help']]) {
    const result = invoke(...args);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage: firebase-emulator-guardian/);
    assert.equal(result.stderr, '');
  }
});

test('the executable reports the package version', () => {
  for (const flag of ['version', '-v', '--version']) {
    const result = invoke(flag);
    assert.equal(result.status, 0);
    assert.equal(result.stdout, metadata.version + '\n');
    assert.equal(result.stderr, '');
  }
});

test('the built executable runs directly on POSIX', { skip: process.platform === 'win32' }, () => {
  const result = spawnSync(bin, ['--version'], { encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.status, 0);
  assert.equal(result.stdout, metadata.version + '\n');
});

test('unknown and malformed invocations are rejected', () => {
  for (const args of [
    ['fake-sensitive-argument'], ['--unknown'], ['--help=false'], ['-hv'], ['--'],
    ['--help', '--version'], ['--help', '--help'], ['help', 'extra'], ['--', 'help'],
  ]) {
    const result = invoke(...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'INVALID_ARGUMENTS: Invalid arguments. Run with --help for usage.\n');
  }
});

test('future operational commands report invalid arguments', () => {
  for (const command of ['init', 'doctor', 'backup', 'list', 'verify', 'restore', 'prune', 'watch']) {
    assert.throws(() => parseArguments([command]), { code: 'INVALID_ARGUMENTS', exitCode: 2 });
  }
  const result = invoke('backup');
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
});

test('argument cardinality and UTF-8 byte length are bounded', () => {
  assert.throws(() => parseArguments(Array(9).fill('-h')), { code: 'INPUT_LIMIT_EXCEEDED' });
  assert.throws(() => parseArguments(['é'.repeat(513)]), { code: 'INPUT_LIMIT_EXCEEDED' });
  const result = invoke('x'.repeat(1025));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /^INPUT_LIMIT_EXCEEDED:/);
  assert.equal(result.stdout, '');
});

test('error codes map to the G1 exit status categories', () => {
  assert.equal(EXIT.success, 0);
  for (const [code, expected] of Object.entries({
    INVALID_ARGUMENTS: 2, CONFIG_MISSING: 2, CONFIG_INVALID: 2, UNSAFE_PATH: 2,
    UNSAFE_FILESYSTEM_ENTRY: 2, INPUT_LIMIT_EXCEEDED: 2, MANIFEST_INVALID: 3,
    SNAPSHOT_MISSING: 3, INVENTORY_MISMATCH: 3, FIREBASE_METADATA_MISSING: 3,
    FIREBASE_METADATA_INVALID: 3, FIREBASE_BINARY_METADATA_MISSING: 3,
    FIREBASE_BINARY_METADATA_INVALID: 3, STORE_LOCKED: 4, FIREBASE_VERSION_UNSUPPORTED: 5,
    EXPORT_FAILED: 6, IO_FAILED: 6, INTERNAL_ERROR: 6, CANCELLED: 130,
  })) {
    assert.equal(new GuardianError(code).exitCode, expected, code);
  }
});

test('unexpected internal exceptions are redacted', () => {
  let stdout = '';
  let stderr = '';
  const exit = runCli(['--version'], () => { throw new Error('synthetic sensitive detail'); }, {
    stdout: (value) => { stdout += value; },
    stderr: (value) => { stderr += value; },
  });
  assert.equal(exit, 6);
  assert.equal(stdout, '');
  assert.equal(stderr, 'INTERNAL_ERROR: Guardian encountered an unexpected error.\n');
});
