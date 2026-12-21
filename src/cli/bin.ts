#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { EXIT, GuardianError } from '../domain/errors.ts';
import { formatDiagnostic, runCli } from './run.ts';

function packageVersion(): string {
  const source = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
  const { version } = JSON.parse(source) as { version?: unknown };
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error('Invalid package version');
  }
  return version;
}

type OutputStream = 'stdout' | 'stderr';
let outputFailed = false;

function handleOutputFailure(stream: OutputStream): void {
  const firstFailure = !outputFailed;
  outputFailed = true;
  process.exitCode = EXIT.failure;
  if (firstFailure && stream === 'stdout' && process.stderr.writable) {
    write('stderr', formatDiagnostic(new GuardianError('IO_FAILED')));
  }
}

function write(stream: OutputStream, message: string): void {
  try {
    process[stream].write(message);
  } catch {
    handleOutputFailure(stream);
  }
}

process.stdout.on('error', () => handleOutputFailure('stdout'));
process.stderr.on('error', () => handleOutputFailure('stderr'));

const exitCode = runCli(process.argv.slice(2), packageVersion, {
  stdout: (message) => write('stdout', message),
  stderr: (message) => write('stderr', message),
});
// Later stream errors can supersede this result while Node drains pending writes.
process.exitCode = outputFailed ? EXIT.failure : exitCode;
