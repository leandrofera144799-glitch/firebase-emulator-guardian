import { constants, type Stats } from 'node:fs';
import { lstat, open, realpath } from 'node:fs/promises';
import { isAbsolute, join, resolve, sep } from 'node:path';
import { GuardianError, type ErrorCode } from '../domain/errors.ts';
import { relativePath } from '../domain/relative-path.ts';

interface LocatedFile {
  readonly path: string;
  readonly stats: Stats;
}

function fileError(error: unknown, missing: ErrorCode): GuardianError {
  if (error instanceof GuardianError) return error;
  const { code } = (error ?? {}) as NodeJS.ErrnoException;
  if (code === 'ENOENT') return new GuardianError(missing);
  if (code === 'ELOOP' || code === 'ENOTDIR') return new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  return new GuardianError('IO_FAILED');
}

// The caller owns the root and serializes writers. These checks detect unsafe entries and
// observable replacement, but portable path-based Node APIs cannot pin parent directories.
export async function inspectRootedFile(
  root: string,
  path: unknown,
  missing: ErrorCode,
): Promise<LocatedFile> {
  const segments = relativePath(path).split('/');
  if (!isAbsolute(root)) throw new GuardianError('UNSAFE_PATH');
  const candidate = resolve(root);
  try {
    const rootStats = await lstat(candidate);
    if (!rootStats.isDirectory() || await realpath(candidate) !== candidate) {
      throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    }

    let current = candidate;
    for (const [index, component] of segments.entries()) {
      current = join(current, component);
      const stats = await lstat(current);
      if (stats.dev !== rootStats.dev) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
      if (index === segments.length - 1) {
        if (!stats.isFile() || stats.nlink !== 1) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
        const canonical = await realpath(current);
        const prefix = candidate.endsWith(sep) ? candidate : candidate + sep;
        if (canonical !== current || !canonical.startsWith(prefix)) {
          throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
        }
        return { path: current, stats };
      }
      if (!stats.isDirectory()) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    }
  } catch (error) {
    throw fileError(error, missing);
  }
  throw new GuardianError('UNSAFE_PATH');
}

function requireSameFile(initial: Stats, observed: Stats): void {
  if (
    !observed.isFile() || observed.nlink !== 1
    || observed.dev !== initial.dev || observed.ino !== initial.ino
    || observed.size !== initial.size || observed.mtimeMs !== initial.mtimeMs
    || observed.ctimeMs !== initial.ctimeMs
  ) {
    throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  }
}

export async function readRootedFile(
  root: string,
  path: unknown,
  maxBytes: number,
  missing: ErrorCode,
): Promise<{ readonly path: string; readonly bytes: Uint8Array }> {
  const file = await inspectRootedFile(root, path, missing);
  if (file.stats.size > maxBytes) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
  try {
    const handle = await open(file.path, flags);
    try {
      requireSameFile(file.stats, await handle.stat());
      const buffer = Buffer.alloc(file.stats.size + 1);
      let length = 0;
      while (length < buffer.length) {
        const { bytesRead } = await handle.read(buffer, length, buffer.length - length, length);
        if (bytesRead === 0) break;
        length += bytesRead;
      }
      if (length > maxBytes) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
      if (length !== file.stats.size) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
      requireSameFile(file.stats, await handle.stat());
      requireSameFile(file.stats, (await inspectRootedFile(root, path, missing)).stats);
      return { path: file.path, bytes: buffer.subarray(0, length) };
    } finally {
      await handle.close();
    }
  } catch (error) {
    throw fileError(error, missing);
  }
}
