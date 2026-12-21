import { GuardianError } from '../domain/errors.ts';
import { LIMITS } from '../domain/limits.ts';
import { isSnapshotId } from '../domain/manifest.ts';
import { relativePath, type RelativePath } from '../domain/relative-path.ts';
import { demoProjectId } from '../domain/validation.ts';

export const maxListEntries = 10_000;
export const defaultListLimit = 1_000;
export const recoveryDirectory = 'recovery';
const grammar = {
  backup: { values: ['config', 'project', 'source', 'java'], flags: ['confirm-complete-quiescent', 'dry-run', 'json'] },
  list: { values: ['config', 'limit'], flags: ['json'] },
  verify: { values: ['config', 'snapshot'], flags: ['json'] },
  restore: { values: ['config', 'snapshot', 'destination'], flags: ['confirm-disposable', 'dry-run', 'json'] },
  doctor: { values: ['config'], flags: ['json'] },
} as const;

export type Command = keyof typeof grammar;
interface Options { readonly config: RelativePath; readonly json: boolean }
export type Operation = Options & (
  | { readonly command: 'backup'; readonly source: RelativePath; readonly project: string; readonly java: string; readonly dryRun: boolean }
  | { readonly command: 'list'; readonly limit: number }
  | { readonly command: 'verify'; readonly snapshot: string }
  | { readonly command: 'restore'; readonly snapshot: string; readonly destination: RelativePath; readonly dryRun: boolean }
  | { readonly command: 'doctor' }
);
export type Invocation = 'help' | 'version' | { readonly help: Command } | Operation;

export function commandName(value: string | undefined): Command | undefined {
  return value && Object.hasOwn(grammar, value) ? value as Command : undefined;
}

function snapshotId(value: unknown): string {
  if (!isSnapshotId(value) || value.length !== 33) throw new GuardianError('UNSAFE_PATH');
  return value;
}

export function parseArguments(args: readonly string[]): Invocation {
  if (args.length > LIMITS.argumentCount || args.some((arg) => Buffer.byteLength(arg) > LIMITS.argumentBytes)) {
    throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  }
  const first = args[0];
  if (!args.length || (args.length === 1 && ['help', '-h', '--help'].includes(first!))) return 'help';
  if (args.length === 1 && ['version', '-v', '--version'].includes(first!)) return 'version';
  const command = commandName(first);
  if (!command) throw new GuardianError('INVALID_ARGUMENTS');
  if (args.length === 2 && (args[1] === '--help' || args[1] === '-h')) return { help: command };

  const values = new Map<string, string>();
  const flags = new Set<string>();
  const validValues: readonly string[] = grammar[command].values;
  const validFlags: readonly string[] = grammar[command].flags;
  for (const arg of args.slice(1)) {
    if (!arg.startsWith('--') || /[\r\n]/.test(arg)) throw new GuardianError('INVALID_ARGUMENTS');
    const equals = arg.indexOf('=');
    const name = arg.slice(2, equals === -1 ? undefined : equals);
    if (equals !== -1 && equals < arg.length - 1 && validValues.includes(name) && !values.has(name)) {
      values.set(name, arg.slice(equals + 1));
    } else if (equals === -1 && validFlags.includes(name) && !flags.has(name)) {
      flags.add(name);
    } else {
      throw new GuardianError('INVALID_ARGUMENTS');
    }
  }
  function required(key: string): string {
    const value = values.get(key);
    if (value === undefined) throw new GuardianError('INVALID_ARGUMENTS');
    return value;
  }
  const options = { config: relativePath(required('config')), json: flags.has('json') };
  switch (command) {
    case 'backup': {
      if (!flags.has('confirm-complete-quiescent')) throw new GuardianError('INVALID_ARGUMENTS');
      const project = demoProjectId(required('project'), 'INVALID_ARGUMENTS');
      const source = relativePath(required('source'));
      const java = required('java');
      if (java.length > LIMITS.versionLength) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
      if (!/^25(?:\.\d+){0,3}(?:\+\d+)?$/.test(java)) throw new GuardianError('INVALID_ARGUMENTS');
      return { command, ...options, project, source, java, dryRun: flags.has('dry-run') };
    }
    case 'list': {
      const rawLimit = values.get('limit');
      if (rawLimit === undefined) return { command, ...options, limit: defaultListLimit };
      if (!/^[1-9]\d*$/.test(rawLimit)) throw new GuardianError('INVALID_ARGUMENTS');
      const limit = Number(rawLimit);
      if (limit > maxListEntries) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
      return { command, ...options, limit };
    }
    case 'verify':
      return { command, ...options, snapshot: snapshotId(required('snapshot')) };
    case 'restore': {
      if (!flags.has('confirm-disposable')) throw new GuardianError('INVALID_ARGUMENTS');
      const snapshot = snapshotId(required('snapshot'));
      const destination = relativePath(required('destination'));
      const segments = destination.split('/');
      if (segments.length !== 2 || segments[0] !== recoveryDirectory || destination !== destination.toLowerCase()) {
        throw new GuardianError('UNSAFE_PATH');
      }
      return { command, ...options, snapshot, destination, dryRun: flags.has('dry-run') };
    }
    case 'doctor':
      return { command, ...options };
  }
}
