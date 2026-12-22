#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { EXIT, GuardianError } from '../domain/errors.ts';
import { guardianVersionPattern } from '../domain/guardian-version.ts';
import { formatDiagnostic, runCli } from './run.ts';

function packageVersion(): string {
  const source = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
  const { version } = JSON.parse(source) as { version?: unknown };
  if (typeof version !== 'string' || !guardianVersionPattern.test(version)) {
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
    process[stream].write(message, (error) => {
      if (error) handleOutputFailure(stream);
    });
  } catch {
    handleOutputFailure(stream);
  }
}

process.stdout.on('error', () => handleOutputFailure('stdout'));
process.stderr.on('error', () => handleOutputFailure('stderr'));

const controller = new AbortController();
process.on('SIGINT', () => controller.abort());
process.on('SIGTERM', () => controller.abort());

const exitCode = await runCli(process.argv.slice(2), packageVersion, {
  stdout: (message) => write('stdout', message),
  stderr: (message) => write('stderr', message),
}, { cwd: process.cwd(), signal: controller.signal });
// Later stream errors can supersede this result while Node drains pending writes.
process.exitCode = outputFailed ? EXIT.failure : exitCode;
