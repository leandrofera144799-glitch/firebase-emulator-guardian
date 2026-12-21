import { GuardianError, type ErrorCode } from './errors.ts';
import { LIMITS } from './limits.ts';

function checkJsonStructure(text: string, invalid: ErrorCode): void {
  // JSON.parse checks syntax first. This pass sees object keys before duplicate names are lost.
  const levels: (Set<string> | undefined)[] = [];
  const tokens = /("[^"\\]*(?:\\.[^"\\]*)*")(\s*:)?|[{}\[\]]/g;
  for (const [token, quoted, colon] of text.matchAll(tokens)) {
    if (token === '{' || token === '[') {
      if (levels.length === LIMITS.jsonDepth) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
      levels.push(token === '{' ? new Set() : undefined);
    } else if (token === '}' || token === ']') {
      levels.pop();
    } else if (quoted && colon) {
      const key = JSON.parse(quoted) as string;
      const keys = levels.at(-1);
      if (!keys || keys.has(key)) throw new GuardianError(invalid);
      keys.add(key);
    }
  }
}

export function boundedJson(bytes: Uint8Array, maxBytes: number, invalid: ErrorCode): unknown {
  if (bytes.byteLength > maxBytes) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  let text: string;
  let value: unknown;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    value = JSON.parse(text) as unknown;
  } catch {
    throw new GuardianError(invalid);
  }
  checkJsonStructure(text, invalid);
  return value;
}
