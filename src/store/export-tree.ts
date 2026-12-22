import { createHash } from 'node:crypto';
import { type BigIntStats } from 'node:fs';
import { lstat, open, opendir, rmdir, unlink, type FileHandle } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { GuardianError } from '../domain/errors.ts';
import { FIREBASE_FORMAT } from '../domain/firebase-format.ts';
import { validateInventory, type InventoryEntry } from '../domain/inventory.ts';
import { LIMITS } from '../domain/limits.ts';
import { relativePath, type RelativePath } from '../domain/relative-path.ts';
import {
  assertDirectory, childPath, createDirectory, openChildDirectory, privateFileMode, readFlags,
  requireUnchanged, sameIdentity, statIfPresent, type Directory,
} from '../filesystem/rooted-directory.ts';
import { inspectRootedFile } from '../filesystem/rooted-file.ts';

interface TreeFile {
  readonly path: RelativePath;
  readonly stats: BigIntStats;
}

export interface ExportTree {
  readonly root: Directory;
  readonly directories: ReadonlyMap<string, Directory>;
  readonly files: readonly TreeFile[];
}

const chunkSize = 64 * 1024;

export async function scanExport(
  root: Directory,
  check: () => void = () => {},
  publishedInventory?: readonly InventoryEntry[],
): Promise<ExportTree> {
  const directories = new Map<string, Directory>();
  const emptyDirectories = new Set<string>();
  const files: TreeFile[] = [];
  let bytes = 0n;

  async function walk(directory: Directory, prefix: string): Promise<void> {
    if (directories.size === 1 + LIMITS.inventoryFiles * (LIMITS.pathDepth - 1)) {
      throw new GuardianError('INPUT_LIMIT_EXCEEDED');
    }
    requireUnchanged(directory.stats, await assertDirectory(directory));
    directories.set(prefix, directory);
    const names = new Set<string>();
    const firstFile = files.length;
    for await (const entry of await opendir(directory.path)) {
      check();
      const path = relativePath(prefix + entry.name);
      const key = entry.name.toLowerCase();
      if (names.has(key)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
      names.add(key);

      const full = childPath(directory, entry.name);
      const stats = await lstat(full, { bigint: true });
      if (stats.dev !== root.stats.dev) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
      if (stats.isDirectory()) {
        if (!prefix && entry.name !== FIREBASE_FORMAT.firestorePath) {
          throw new GuardianError('FIREBASE_METADATA_INVALID');
        }
        const child = await openChildDirectory(directory, entry.name);
        requireUnchanged(stats, child.stats);
        await walk(child, path + '/');
      } else {
        if (!stats.isFile() || stats.nlink !== 1n) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
        if (!prefix && entry.name !== FIREBASE_FORMAT.envelopePath) {
          throw new GuardianError('FIREBASE_METADATA_INVALID');
        }
        bytes += stats.size;
        if (files.length === LIMITS.inventoryFiles || bytes > BigInt(LIMITS.inventoryBytes)) {
          throw new GuardianError('INPUT_LIMIT_EXCEEDED');
        }
        files.push({ path, stats });
      }
    }
    requireUnchanged(directory.stats, await assertDirectory(directory));
    if (prefix && firstFile === files.length) {
      if (!publishedInventory) throw new GuardianError('FIREBASE_METADATA_INVALID');
      emptyDirectories.add(prefix);
    }
  }

  await walk(root, '');
  files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const tree = { root, directories, files };
  if (publishedInventory && emptyDirectories.size) {
    // An empty directory can be investigated only if it is an exact ancestor of an inventoried file.
    // Directories with observed files are covered by the exact file-inventory comparison.
    for (const { path } of publishedInventory) {
      for (let slash = path.indexOf('/'); slash !== -1; slash = path.indexOf('/', slash + 1)) {
        emptyDirectories.delete(path.slice(0, slash + 1));
      }
    }
    if (emptyDirectories.size) {
      await assertExportUnchanged(tree, check);
      throw new GuardianError('FIREBASE_METADATA_INVALID');
    }
  }
  return tree;
}

export async function assertExportUnchanged(tree: ExportTree, check: () => void, renamedRoot?: string): Promise<void> {
  for (const [prefix, directory] of tree.directories) {
    check();
    const current = renamedRoot === undefined ? directory
      : { path: join(renamedRoot, prefix.slice(0, -1)), stats: directory.stats };
    // Only the moved root may have a new change time because of the rename.
    requireUnchanged(directory.stats, await assertDirectory(current), renamedRoot !== undefined && prefix === '');
  }
  for (const file of tree.files) {
    check();
    requireUnchanged(file.stats, await lstat(join(renamedRoot ?? tree.root.path, file.path), { bigint: true }));
  }
}

async function readChunks(
  root: Directory,
  file: TreeFile,
  buffer: Buffer,
  consume: (chunk: Buffer) => void | Promise<void>,
  onChunk: () => void | Promise<void>,
): Promise<void> {
  await assertDirectory(root);
  const located = await inspectRootedFile(root.path, file.path, 'INVENTORY_MISMATCH');
  const handle = await open(located.path, readFlags);
  try {
    requireUnchanged(file.stats, await handle.stat({ bigint: true }));
    let length = 0;
    const limit = Number(file.stats.size);
    for (;;) {
      const { bytesRead } = await handle.read(buffer, 0, Math.min(buffer.length, limit - length + 1), length);
      if (!bytesRead) break;
      length += bytesRead;
      if (length > limit) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
      await onChunk();
      await consume(buffer.subarray(0, bytesRead));
    }
    if (length !== limit) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    requireUnchanged(file.stats, await handle.stat({ bigint: true }));
    requireUnchanged(file.stats, await lstat(located.path, { bigint: true }));
  } finally {
    await handle.close();
  }
}

export async function hashExport(
  tree: ExportTree,
  onChunk: () => void | Promise<void>,
  check: () => void,
): Promise<readonly InventoryEntry[]> {
  const entries: InventoryEntry[] = [];
  const buffer = Buffer.alloc(chunkSize);
  for (const file of tree.files) {
    check();
    const hash = createHash('sha256');
    await readChunks(tree.root, file, buffer, (chunk) => { hash.update(chunk); }, onChunk);
    entries.push({ path: file.path, bytes: Number(file.stats.size), sha256: hash.digest('hex') });
  }
  await assertExportUnchanged(tree, check);
  return validateInventory(entries);
}

interface OwnedEntry {
  readonly parent: Directory;
  readonly name: string;
  readonly stats?: BigIntStats;
  readonly isDirectory: boolean;
}

export class StagingJournal {
  readonly #entries: OwnedEntry[] = [];

  async directory(parent: Directory, name: string): Promise<Directory> {
    // Track uncertain creates without treating their paths as owned.
    const index = this.#entries.push({ parent, name, isDirectory: true }) - 1;
    const directory = await createDirectory(parent, name);
    this.#entries[index] = { parent, name, stats: directory.stats, isDirectory: true };
    return directory;
  }

  async file(parent: Directory, name: string, write: (handle: FileHandle) => Promise<void>): Promise<void> {
    await assertDirectory(parent);
    const index = this.#entries.push({ parent, name, isDirectory: false }) - 1;
    const handle = await open(childPath(parent, name), 'wx', privateFileMode);
    try {
      const stats = await handle.stat({ bigint: true });
      if (!stats.isFile() || stats.dev !== parent.stats.dev || stats.nlink !== 1n) {
        throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
      }
      this.#entries[index] = { parent, name, stats, isDirectory: false };
      await write(handle);
    } finally {
      await handle.close();
    }
  }

  async clean(): Promise<void> {
    for (const { parent, name, stats, isDirectory } of this.#entries.toReversed()) {
      await assertDirectory(parent);
      const path = childPath(parent, name);
      const current = await statIfPresent(path);
      if (!current) continue;
      if (!stats || !sameIdentity(stats, current) || (isDirectory ? !current.isDirectory()
        : !current.isFile() || current.nlink !== 1n)) {
        throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
      }
      if (isDirectory) await rmdir(path);
      else await unlink(path);
    }
  }
}

export async function copyExport(
  tree: ExportTree,
  destination: Directory,
  journal: StagingJournal,
  onChunk: () => void | Promise<void>,
  syncFile: (handle: FileHandle) => Promise<void>,
  check: () => void,
): Promise<readonly InventoryEntry[]> {
  const entries: InventoryEntry[] = [];
  const destinations = new Map([['', destination]]);
  for (const path of tree.directories.keys()) {
    if (!path) continue;
    check();
    const lastSlash = path.lastIndexOf('/', path.length - 2);
    const parent = destinations.get(path.slice(0, lastSlash + 1))!;
    destinations.set(path, await journal.directory(parent, path.slice(lastSlash + 1, -1)));
  }

  const buffer = Buffer.alloc(chunkSize);
  for (const file of tree.files) {
    check();
    const parent = destinations.get(file.path.slice(0, file.path.lastIndexOf('/') + 1))!;
    const hash = createHash('sha256');
    await journal.file(parent, basename(file.path), async (handle) => {
      let position = 0;
      await readChunks(tree.root, file, buffer, async (chunk) => {
        hash.update(chunk);
        let written = 0;
        while (written < chunk.length) {
          const { bytesWritten } = await handle.write(chunk, written, chunk.length - written, position);
          if (!bytesWritten) throw new GuardianError('IO_FAILED');
          written += bytesWritten;
          position += bytesWritten;
        }
      }, onChunk);
      await syncFile(handle);
    });
    entries.push({ path: file.path, bytes: Number(file.stats.size), sha256: hash.digest('hex') });
  }
  await assertExportUnchanged(tree, check);
  return validateInventory(entries);
}
