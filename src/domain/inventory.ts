import { GuardianError } from './errors.ts';
import { LIMITS } from './limits.ts';
import { relativePath, type RelativePath } from './relative-path.ts';
import { strictObject } from './validation.ts';

export interface InventoryEntry {
  readonly path: RelativePath;
  readonly bytes: number;
  readonly sha256: string;
}

interface PathEntry {
  readonly path: string;
  readonly isFile: boolean;
}

function recordPath(paths: Map<string, PathEntry>, path: RelativePath): void {
  let prefix = '';
  const parts = path.split('/');
  for (const [index, part] of parts.entries()) {
    prefix = prefix ? prefix + '/' + part : part;
    const key = prefix.toLowerCase();
    const isFile = index === parts.length - 1;
    const known = paths.get(key);
    if (known && (known.path !== prefix || known.isFile || isFile)) {
      throw new GuardianError('MANIFEST_INVALID');
    }
    paths.set(key, { path: prefix, isFile });
  }
}

export function validateInventory(value: unknown): readonly InventoryEntry[] {
  if (!Array.isArray(value) || value.length === 0) throw new GuardianError('MANIFEST_INVALID');
  if (value.length > LIMITS.inventoryFiles) throw new GuardianError('INPUT_LIMIT_EXCEEDED');

  let totalBytes = 0;
  let previous = '';
  const paths = new Map<string, PathEntry>();
  const result: InventoryEntry[] = [];
  for (const item of value) {
    const file = strictObject(item, ['path', 'bytes', 'sha256'], 'MANIFEST_INVALID');
    const path = relativePath(file.path);
    const { bytes, sha256 } = file;
    if (
      path <= previous
      || typeof bytes !== 'number' || !Number.isSafeInteger(bytes) || bytes < 0 || Object.is(bytes, -0)
      || typeof sha256 !== 'string' || sha256.length !== 64 || /[^0-9a-f]/.test(sha256)
    ) {
      throw new GuardianError('MANIFEST_INVALID');
    }
    if (bytes > LIMITS.inventoryBytes - totalBytes) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
    recordPath(paths, path);
    totalBytes += bytes;
    previous = path;
    result.push({ path, bytes, sha256 });
  }
  return result;
}

export function requireMatchingInventory(
  expected: readonly InventoryEntry[],
  observed: readonly InventoryEntry[],
): void {
  if (
    expected.length !== observed.length
    || expected.some((file, index) => {
      const other = observed[index];
      return !other || file.path !== other.path || file.bytes !== other.bytes || file.sha256 !== other.sha256;
    })
  ) {
    throw new GuardianError('INVENTORY_MISMATCH');
  }
}
