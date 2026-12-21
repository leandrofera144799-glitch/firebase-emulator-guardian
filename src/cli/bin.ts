#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { runCli } from './run.ts';

function packageVersion(): string {
  const source = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
  const { version } = JSON.parse(source) as { version?: unknown };
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error('Invalid package version');
  }
  return version;
}

process.exitCode = runCli(process.argv.slice(2), packageVersion, {
  stdout: (message) => process.stdout.write(message),
  stderr: (message) => process.stderr.write(message),
});
