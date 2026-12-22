import { constants, type BigIntStats } from 'node:fs';
import { lstat, mkdir, open, opendir, realpath } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { GuardianError, type ErrorCode } from '../domain/errors.ts';
import { relativePath } from '../domain/relative-path.ts';

export interface Directory {
  readonly path: string;
  readonly stats: BigIntStats;
}

export const privateDirectoryMode = 0o700;
export const privateFileMode = 0o600;
export const readFlags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);

export function errno(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException | null)?.code;
}

export async function statIfPresent(path: string): Promise<BigIntStats | undefined> {
  try {
    return await lstat(path, { bigint: true });
  } catch (error) {
    if (errno(error) !== 'ENOENT') throw error;
    return undefined;
  }
}

export function filesystemError(error: unknown, missing: ErrorCode = 'IO_FAILED'): GuardianError {
  if (error instanceof GuardianError) return error;
  if (errno(error) === 'ENOENT') return new GuardianError(missing);
  if (errno(error) === 'ENOTDIR' || errno(error) === 'ELOOP') {
    return new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  }
  return new GuardianError('IO_FAILED');
}

export function sameIdentity(first: BigIntStats, second: BigIntStats): boolean {
  return first.dev === second.dev && first.ino === second.ino && first.birthtimeNs === second.birthtimeNs;
}

export function requireUnchanged(first: BigIntStats, second: BigIntStats, renamedDirectory = false): void {
  const changedCtime = first.ctimeNs !== second.ctimeNs;
  const renameMayChangeCtime = renamedDirectory && first.isDirectory() && second.isDirectory();
  if (!sameIdentity(first, second) || first.mode !== second.mode || first.nlink !== second.nlink
    || first.size !== second.size || first.mtimeNs !== second.mtimeNs || (changedCtime && !renameMayChangeCtime)) {
    throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  }
}

export function childPath(parent: Directory, name: string): string {
  if (relativePath(name).includes('/')) throw new GuardianError('UNSAFE_PATH');
  return join(parent.path, name);
}

async function inspectDirectory(path: string, device?: bigint): Promise<Directory> {
  const stats = await lstat(path, { bigint: true });
  if (!stats.isDirectory() || (device !== undefined && stats.dev !== device) || await realpath(path) !== path) {
    throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  }
  return { path, stats };
}

export function requireAbsolute(path: string): void {
  if (typeof path !== 'string' || !isAbsolute(path) || resolve(path) !== path) {
    throw new GuardianError('UNSAFE_PATH');
  }
}

export async function openPrivateDirectory(path: string): Promise<Directory> {
  requireAbsolute(path);
  const root = await inspectDirectory(path);
  const uid = process.getuid?.();
  if (uid !== undefined && (root.stats.uid !== BigInt(uid) || (root.stats.mode & 0o077n) !== 0n)) {
    throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  }
  return root;
}

export async function assertDirectory(directory: Directory): Promise<BigIntStats> {
  const current = await inspectDirectory(directory.path, directory.stats.dev);
  if (!sameIdentity(directory.stats, current.stats)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  return current.stats;
}

export async function openChildDirectory(parent: Directory, name: string): Promise<Directory> {
  await assertDirectory(parent);
  return inspectDirectory(childPath(parent, name), parent.stats.dev);
}

export async function createDirectory(parent: Directory, name: string): Promise<Directory> {
  await assertDirectory(parent);
  await mkdir(childPath(parent, name), { mode: privateDirectoryMode });
  return openChildDirectory(parent, name);
}

export async function inspectDirectoryNames(directory: Directory, names: readonly string[]): Promise<ReadonlySet<string>> {
  const before = await assertDirectory(directory);
  const observed = new Set<string>();
  for await (const entry of await opendir(directory.path)) {
    if (!names.includes(entry.name)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    observed.add(entry.name);
  }
  requireUnchanged(before, await assertDirectory(directory));
  return observed;
}

export async function requireDirectoryNames(directory: Directory, names: readonly string[]): Promise<void> {
  await inspectDirectoryNames(directory, names);
}

export async function syncDirectory(directory: Directory): Promise<void> {
  await assertDirectory(directory);
  const handle = await open(directory.path, readFlags | (constants.O_DIRECTORY ?? 0));
  try {
    const stats = await handle.stat({ bigint: true });
    if (!stats.isDirectory() || !sameIdentity(stats, directory.stats)) {
      throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    }
    await handle.sync();
  } finally {
    await handle.close();
  }
}
