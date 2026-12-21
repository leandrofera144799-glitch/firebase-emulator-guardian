import { parseArgs } from 'node:util';
import { GuardianError } from '../domain/errors.ts';
import { LIMITS } from '../domain/limits.ts';

export type Invocation = 'help' | 'version';

export function parseArguments(args: readonly string[]): Invocation {
  if (args.length > LIMITS.argumentCount || args.some((arg) => Buffer.byteLength(arg) > LIMITS.argumentBytes)) {
    throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  }
  if (args.length === 0) {
    return 'help';
  }
  if (args.length !== 1) {
    throw new GuardianError('INVALID_ARGUMENTS');
  }

  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: [...args],
      options: { help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' } },
      allowPositionals: true,
      tokens: true,
    });
  } catch {
    throw new GuardianError('INVALID_ARGUMENTS');
  }
  if (parsed.tokens?.length === 1) {
    const token = parsed.tokens[0];
    if (token?.kind === 'option' && (token.name === 'help' || token.name === 'version')) {
      return token.name;
    }
    if (token?.kind === 'positional' && (token.value === 'help' || token.value === 'version')) {
      return token.value;
    }
  }
  throw new GuardianError('INVALID_ARGUMENTS');
}
