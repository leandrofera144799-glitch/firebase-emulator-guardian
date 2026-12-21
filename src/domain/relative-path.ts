import { GuardianError } from './errors.ts';
import { LIMITS } from './limits.ts';

declare const pathBrand: unique symbol;
export type RelativePath = string & { readonly [pathBrand]: true };

const reservedWindowsName = /^(?:CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(?:[. ]|$)/i;

export function relativePath(value: unknown): RelativePath {
  if (typeof value !== 'string' || value.length === 0) {
    throw new GuardianError('UNSAFE_PATH');
  }
  if (value.length > LIMITS.relativePathLength) {
    throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  }
  const segments = value.split('/');
  if (segments.length > LIMITS.pathDepth || segments.some((part) => part.length > LIMITS.pathSegmentLength)) {
    throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  }
  for (const part of segments) {
    if (
      !part || /[^a-zA-Z0-9_. -]/.test(part)
      || part.startsWith(' ') || part.startsWith('-')
      || part.endsWith('.') || part.endsWith(' ')
      || reservedWindowsName.test(part)
    ) {
      throw new GuardianError('UNSAFE_PATH');
    }
  }
  return value as RelativePath;
}

export function pathsOverlap(first: RelativePath, second: RelativePath): boolean {
  const a = first.toLowerCase();
  const b = second.toLowerCase();
  return a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
}
