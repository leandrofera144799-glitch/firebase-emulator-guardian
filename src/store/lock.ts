import { randomBytes } from 'node:crypto';
import { open, rmdir, unlink } from 'node:fs/promises';
import { GuardianError } from '../domain/errors.ts';
import { readRootedFile } from '../filesystem/rooted-file.ts';
import {
  assertDirectory, childPath, createDirectory, errno, filesystemError, openChildDirectory,
  privateFileMode, requireDirectoryNames, statIfPresent, type Directory,
} from '../filesystem/rooted-directory.ts';

export const lockName = '.lock';
const ownerName = 'owner';
const ownerSyntax = /^[a-f0-9]{32}\n$/;
const ownerBytes = 33;

export class StoreLocked extends GuardianError {
  constructor(readonly state: 'occupied' | 'unconfirmed', options?: { cause: GuardianError }) {
    super('STORE_LOCKED');
    if (options) this.cause = options.cause;
  }
}

export interface StoreLease {
  readonly operationId: string;
  assertOwned(): Promise<void>;
  release(): Promise<void>;
}

async function readOwner(lock: Directory): Promise<string> {
  await requireDirectoryNames(lock, [ownerName]);
  const { bytes } = await readRootedFile(lock.path, ownerName, ownerBytes, 'STORE_LOCKED');
  await assertDirectory(lock);
  const value = Buffer.from(bytes).toString('latin1');
  if (!ownerSyntax.test(value) || bytes.length !== ownerBytes) throw new StoreLocked('unconfirmed');
  return value.slice(0, -1);
}

/** Observe the lock without acquiring it or disclosing its token. */
export async function inspectStoreLock(root: Directory): Promise<'absent' | 'occupied' | 'unconfirmed'> {
  if (!await statIfPresent(childPath(root, lockName))) return 'absent';
  try {
    await readOwner(await openChildDirectory(root, lockName));
    return 'occupied';
  } catch {
    return 'unconfirmed';
  }
}

export async function acquireStoreLock(
  root: Directory,
  afterExclusiveCreate?: () => void | Promise<void>,
): Promise<StoreLease> {
  let lock: Directory;
  try {
    lock = await createDirectory(root, lockName);
  } catch (error) {
    if (errno(error) !== 'EEXIST') {
      // A post-mkdir inspection can fail. Preserve any directory that may have been created.
      try {
        await openChildDirectory(root, lockName);
      } catch (inspectionError) {
        if (errno(inspectionError) === 'ENOENT') throw filesystemError(error);
      }
      throw new StoreLocked('unconfirmed');
    }
    try {
      await readOwner(await openChildDirectory(root, lockName));
    } catch {
      throw new StoreLocked('unconfirmed');
    }
    throw new StoreLocked('occupied');
  }

  let operationId: string;
  try {
    operationId = randomBytes(16).toString('hex');
    await afterExclusiveCreate?.();
    await assertDirectory(lock);
    const handle = await open(childPath(lock, ownerName), 'wx', privateFileMode);
    try {
      await handle.writeFile(operationId + '\n', 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
  } catch (error) {
    throw new StoreLocked('unconfirmed', { cause: filesystemError(error) });
  }

  let releaseAttempted = false;
  async function assertOwned(): Promise<void> {
    try {
      await assertDirectory(root);
      if (await readOwner(lock) !== operationId) throw new StoreLocked('unconfirmed');
    } catch {
      throw new StoreLocked('unconfirmed');
    }
  }

  return {
    operationId,
    async assertOwned() {
      if (releaseAttempted) throw new StoreLocked('unconfirmed');
      await assertOwned();
    },
    async release() {
      if (releaseAttempted) throw new StoreLocked('unconfirmed');
      releaseAttempted = true;
      await assertOwned();
      try {
        await unlink(childPath(lock, ownerName));
        await assertDirectory(lock);
        await rmdir(lock.path);
      } catch {
        throw new StoreLocked('unconfirmed');
      }
    },
  };
}
