import { randomBytes } from 'node:crypto';
import { lstat, opendir, readFile, rename, type FileHandle } from 'node:fs/promises';
import { dirname, isAbsolute, relative, sep } from 'node:path';
import { validateFirebaseExport } from '../adapters/firebase/export-metadata.ts';
import { GuardianError, type ErrorCode } from '../domain/errors.ts';
import { requireMatchingInventory, type InventoryEntry } from '../domain/inventory.ts';
import { LIMITS } from '../domain/limits.ts';
import { isSnapshotId, parseManifest, validateManifest, type SnapshotManifestV1 } from '../domain/manifest.ts';
import { demoProjectId, strictObject } from '../domain/validation.ts';
import {
  assertDirectory, childPath, createDirectory, errno, filesystemError, inspectDirectoryNames, openChildDirectory,
  openPrivateDirectory, requireAbsolute, requireDirectoryNames, requireUnchanged, sameIdentity, statIfPresent, syncDirectory,
  type Directory,
} from '../filesystem/rooted-directory.ts';
import { readRootedFile } from '../filesystem/rooted-file.ts';
import { assertExportUnchanged, copyExport, hashExport, scanExport, StagingJournal } from './export-tree.ts';
import { acquireStoreLock, lockName, StoreLocked, type StoreLease } from './lock.ts';

const stagingName = 'staging';
const snapshotsName = 'snapshots';
const exportName = 'export';
const manifestName = 'manifest.json';

export interface SnapshotRequest {
  readonly storeRoot: string;
  readonly exportRoot: string;
  readonly projectId: string;
  // These versions describe the completed source export and must be observed by the caller.
  readonly sourceProducer: Pick<SnapshotManifestV1['producer'],
    'javaVersion' | 'firebaseCliVersion' | 'firestoreEmulatorVersion'>;
  readonly signal?: AbortSignal;
}

export type OperationStep =
  | 'lock' | 'lock-metadata' | 'source' | 'stage' | 'copy' | 'copy-chunk'
  | 'hash' | 'hash-chunk' | 'manifest' | 'verify' | 'verify-chunk'
  | 'file-sync' | 'pre-sync' | 'pre-directory-sync' | 'before-rename' | 'rename'
  | 'after-rename' | 'post-directory-sync' | 'cleanup' | 'release';

export interface StoreIssue {
  readonly step: OperationStep;
  readonly code: ErrorCode;
  readonly detail?: 'lock-unconfirmed' | 'destination-exists' | 'cross-device' | 'directory-sync-unavailable';
  readonly causeCode?: ErrorCode;
}

export type SnapshotResult =
  | { readonly status: 'not-published'; readonly issues: readonly StoreIssue[] }
  | { readonly status: 'published'; readonly snapshotId: string }
  | { readonly status: 'published-durability-incomplete'; readonly snapshotId: string; readonly issues: readonly StoreIssue[] }
  | {
    readonly status: 'inspection-required';
    readonly publication: 'not-published' | 'published' | 'unknown';
    readonly durability: 'confirmed' | 'incomplete' | 'unknown';
    readonly snapshotId?: string;
    readonly operationId?: string;
    readonly issues: readonly StoreIssue[];
  };

class DestinationExists extends GuardianError {
  constructor() { super('IO_FAILED'); }
}

/** A verification error followed by an unconfirmed lease release. */
export class SnapshotVerificationReleaseError extends StoreLocked {
  readonly verification: Pick<GuardianError, 'code' | 'exitCode'>;

  constructor(primary: GuardianError) {
    super('unconfirmed');
    this.verification = { code: primary.code, exitCode: primary.exitCode };
    delete this.stack;
  }
}

function issue(step: OperationStep, error: unknown): StoreIssue {
  const { code } = filesystemError(error);
  if (error instanceof StoreLocked && error.state === 'unconfirmed') {
    const cause = error.cause instanceof GuardianError ? { causeCode: error.cause.code } : {};
    return { step, code, detail: 'lock-unconfirmed', ...cause };
  }
  if (error instanceof DestinationExists || (step === 'rename' && errno(error) === 'EEXIST')) {
    return { step, code, detail: 'destination-exists' };
  }
  if (errno(error) === 'EXDEV') return { step, code, detail: 'cross-device' };
  return { step, code };
}

function nested(parent: string, child: string): boolean {
  const suffix = relative(parent.toLowerCase(), child.toLowerCase());
  return suffix === '' || (!isAbsolute(suffix) && suffix !== '..' && !suffix.startsWith('..' + sep));
}

async function rejectOverlap(first: Directory, second: Directory): Promise<void> {
  // Also catch an observable alias of either root in the other root's ancestor chain.
  for (const [root, child] of [[first, second], [second, first]] as const) {
    let path = child.path;
    for (;;) {
      if (sameIdentity(root.stats, await lstat(path, { bigint: true }))) {
        throw new GuardianError('UNSAFE_PATH');
      }
      const parent = dirname(path);
      if (parent === path) break;
      path = parent;
    }
  }
}

async function managedDirectory(root: Directory, name: string): Promise<Directory> {
  try {
    return await createDirectory(root, name);
  } catch (error) {
    if (errno(error) !== 'EEXIST') throw error;
    return openChildDirectory(root, name);
  }
}

async function requireVacant(parent: Directory, id: string): Promise<void> {
  await assertDirectory(parent);
  for await (const entry of await opendir(parent.path)) {
    if (entry.name.toLowerCase() === id.toLowerCase()) throw new DestinationExists();
  }
  if (await statIfPresent(childPath(parent, id))) throw new DestinationExists();
  await assertDirectory(parent);
}

async function findPublishedDirectory(parent: Directory, name: string): Promise<Directory | undefined> {
  requireUnchanged(parent.stats, await assertDirectory(parent));
  const observed = await statIfPresent(childPath(parent, name));
  let directory: Directory | undefined;
  if (observed) {
    directory = await openChildDirectory(parent, name);
    requireUnchanged(observed, directory.stats);
  }
  // Only the direct lookup can establish absence, and only under the same stable parent.
  requireUnchanged(parent.stats, await assertDirectory(parent));
  return directory;
}

async function checkSnapshot(
  snapshot: Directory,
  onChunk: () => void | Promise<void>,
  check: () => void,
  location: 'staged' | 'published',
) {
  const before = await assertDirectory(snapshot);
  if (location === 'published') requireUnchanged(snapshot.stats, before);
  const names = await inspectDirectoryNames(snapshot, [manifestName, exportName]);
  requireUnchanged(before, await assertDirectory(snapshot));
  if (!names.has(manifestName)) throw new GuardianError('MANIFEST_INVALID');
  const { bytes, path } = await readRootedFile(snapshot.path, manifestName, LIMITS.manifestBytes, 'UNSAFE_FILESYSTEM_ENTRY');
  const start = await lstat(path, { bigint: true });
  const manifest = parseManifest(bytes);
  if (!names.has(exportName)) {
    requireUnchanged(before, await assertDirectory(snapshot));
    throw new GuardianError('INVENTORY_MISMATCH');
  }
  const exported = await openChildDirectory(snapshot, exportName);
  const tree = await scanExport(exported, check, location === 'published' ? manifest.files : undefined);
  let files: readonly InventoryEntry[];
  try {
    // Keep missing Firebase metadata ahead of a mismatch in the file inventory.
    await validateFirebaseExport(exported.path);
    files = await hashExport(tree, onChunk, check);
  } catch (error) {
    if (error instanceof GuardianError && (error.code === 'FIREBASE_METADATA_MISSING'
      || error.code === 'FIREBASE_BINARY_METADATA_MISSING' || error.code === 'INVENTORY_MISMATCH')) {
      // Classify the loss only while the scanned tree and its manifest are still current.
      await assertVerifiedContents();
    }
    throw error;
  }
  async function assertVerifiedContents(): Promise<void> {
    await assertExportUnchanged(tree, check);
    const reread = await readRootedFile(snapshot.path, manifestName, LIMITS.manifestBytes, 'UNSAFE_FILESYSTEM_ENTRY');
    requireUnchanged(start, await lstat(path, { bigint: true }));
    if (!Buffer.from(bytes).equals(reread.bytes)) throw new GuardianError('INVENTORY_MISMATCH');
    requireUnchanged(before, await assertDirectory(snapshot));
  }
  await assertVerifiedContents();
  requireMatchingInventory(manifest.files, files);
  return { manifest, tree, assertVerifiedContents };
}

/** Structural and file-set integrity under a trusted store lock. */
export async function verifyPublishedSnapshot(rootPath: string, snapshotId: string): Promise<SnapshotManifestV1> {
  if (!isSnapshotId(snapshotId)) throw new GuardianError('UNSAFE_PATH');
  try {
    const root = await openPrivateDirectory(rootPath);
    const lease = await acquireStoreLock(root);
    let primary: GuardianError | undefined;
    try {
      const lockedRoot = { path: root.path, stats: await assertDirectory(root) };
      const names = await inspectDirectoryNames(lockedRoot, [lockName, snapshotsName, stagingName]);
      const published = await findPublishedDirectory(lockedRoot, snapshotsName);
      if (!published && names.has(snapshotsName)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
      const snapshot = published && await findPublishedDirectory(published, snapshotId);
      if (!snapshot) throw new GuardianError('SNAPSHOT_MISSING');
      const { manifest } = await checkSnapshot(snapshot, () => {}, () => {}, 'published');
      if (manifest.snapshotId !== snapshotId) throw new GuardianError('MANIFEST_INVALID');
      return manifest;
    } catch (error) {
      primary = filesystemError(error, 'UNSAFE_FILESYSTEM_ENTRY');
      throw primary;
    } finally {
      try {
        await lease.release();
      } catch (error) {
        // StoreLease reports any failed release as STORE_LOCKED with unconfirmed ownership.
        if (primary) throw new SnapshotVerificationReleaseError(primary);
        throw error;
      }
    }
  } catch (error) {
    throw filesystemError(error);
  }
}

/**
 * Use only for an explicitly authorized, completed local export. All validators always run.
 * The optional internal observer supports test fault injection and phase measurements.
 */
export async function publishSnapshot(
  request: SnapshotRequest,
  observe?: (step: OperationStep) => void | Promise<void>,
): Promise<SnapshotResult> {
  let lease: StoreLease | undefined;
  let step: OperationStep = 'lock';
  let snapshotId: string | undefined;
  let publication: 'not-published' | 'published' | 'unknown' = 'not-published';
  let synced = false;
  let inspection = false;
  const journal = new StagingJournal();
  const issues: StoreIssue[] = [];

  function checkCancellation(): void {
    if (publication === 'not-published' && request.signal?.aborted) throw new GuardianError('CANCELLED');
  }

  async function at(next: OperationStep): Promise<void> {
    step = next;
    if (next !== 'cleanup' && next !== 'release') checkCancellation();
    if (observe) await observe(next);
    if (next !== 'cleanup' && next !== 'release') checkCancellation();
  }

  async function flushFile(handle: FileHandle, operation: OperationStep): Promise<void> {
    await at('file-sync');
    await handle.sync();
    step = operation;
  }

  async function flushDirectories(directories: readonly Directory[], phase: 'pre-directory-sync' | 'post-directory-sync') {
    if (process.platform === 'win32') return;
    for (const directory of directories) {
      await at(phase);
      await syncDirectory(directory);
    }
  }

  try {
    await at('lock');
    requireAbsolute(request.storeRoot);
    requireAbsolute(request.exportRoot);
    if (nested(request.storeRoot, request.exportRoot) || nested(request.exportRoot, request.storeRoot)) {
      throw new GuardianError('UNSAFE_PATH');
    }
    const root = await openPrivateDirectory(request.storeRoot);
    lease = await acquireStoreLock(root, () => at('lock-metadata'));

    await at('source');
    const projectId = demoProjectId(request.projectId, 'MANIFEST_INVALID');
    const sourceProducer = strictObject(request.sourceProducer,
      ['javaVersion', 'firebaseCliVersion', 'firestoreEmulatorVersion'], 'MANIFEST_INVALID');
    const { version } = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')) as
      { version?: unknown };
    const producer = { guardianVersion: version, nodeVersion: process.versions.node, ...sourceProducer };
    const source = await openPrivateDirectory(request.exportRoot);
    await rejectOverlap(root, source);
    await validateFirebaseExport(source.path);
    const sourceTree = await scanExport(source, checkCancellation);

    await at('stage');
    await requireDirectoryNames(root, [lockName, snapshotsName, stagingName]);
    const staging = await managedDirectory(root, stagingName);
    const published = await managedDirectory(root, snapshotsName);
    if (sameIdentity(staging.stats, published.stats)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    const prepared = await journal.directory(staging, lease.operationId);
    const exported = await journal.directory(prepared, exportName);

    await at('copy');
    const copied = await copyExport(sourceTree, exported, journal, () => at('copy-chunk'),
      (handle) => flushFile(handle, 'copy'), checkCancellation);

    await at('hash');
    // Copy populated the directory after its creation. Observe the same directory before scanning the copied export.
    const copiedExport = { path: exported.path, stats: await assertDirectory(exported) };
    const files = await hashExport(await scanExport(copiedExport, checkCancellation), () => at('hash-chunk'), checkCancellation);
    requireMatchingInventory(copied, files);
    const completedAt = new Date().toISOString();
    const id = completedAt.slice(0, 19).replaceAll(/[-:]/g, '') + 'Z-' + randomBytes(8).toString('hex');
    const manifest = validateManifest({
      schemaVersion: 1, snapshotId: id, completedAt, projectId,
      scope: 'firestore-default-native', producer, files,
    });
    snapshotId = id;

    await at('manifest');
    const serialized = Buffer.from(JSON.stringify(manifest) + '\n', 'utf8');
    if (serialized.byteLength > LIMITS.manifestBytes) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
    await journal.file(prepared, manifestName, async (handle) => {
      await handle.writeFile(serialized);
      await flushFile(handle, 'manifest');
    });

    await at('verify');
    const verified = await checkSnapshot(prepared, () => at('verify-chunk'), checkCancellation, 'staged');
    if (JSON.stringify(verified.manifest) !== JSON.stringify(manifest)) {
      throw new GuardianError('INVENTORY_MISMATCH');
    }
    await at('pre-sync');
    await flushDirectories([...verified.tree.directories.values()].reverse().concat(prepared, staging, published, root),
      'pre-directory-sync');

    await at('before-rename');
    await at('rename');
    await lease.assertOwned();
    await verified.assertVerifiedContents();
    await assertDirectory(staging);
    await requireVacant(published, id);
    const destination = childPath(published, id);
    checkCancellation();
    // Rename can replace an empty directory on POSIX. The private-root lease
    // excludes concurrent cooperating publishers across the vacancy check and rename.
    try {
      await rename(prepared.path, destination);
    } catch (error) {
      // A reported failure is pre-commit only if the staged identity still has its original name.
      publication = 'unknown';
      inspection = true;
      try {
        await assertDirectory(staging);
        await assertDirectory(published);
        const current = await statIfPresent(prepared.path);
        const final = await statIfPresent(destination);
        if (current?.isDirectory() && sameIdentity(prepared.stats, current)
          && (!final || !sameIdentity(prepared.stats, final))) {
          publication = 'not-published';
          inspection = false;
        }
      } catch {
        // The names could not be reconciled. Keep the lease and both locations for inspection.
      }
      throw error;
    }
    publication = 'published';

    await at('after-rename');
    await flushDirectories([published, staging], 'post-directory-sync');
    synced = process.platform !== 'win32';
    if (!synced) issues.push({ step: 'post-directory-sync', code: 'IO_FAILED', detail: 'directory-sync-unavailable' });
  } catch (error) {
    issues.push(issue(step, error));
    inspection ||= error instanceof StoreLocked && error.state === 'unconfirmed';
  }

  if (lease && !inspection) {
    if (publication === 'not-published') {
      try {
        await at('cleanup');
        await lease.assertOwned();
        await journal.clean();
      } catch (error) {
        issues.push(issue('cleanup', error));
        inspection = true;
      }
    }
    try {
      await at('release');
      await lease.release();
    } catch (error) {
      issues.push(issue('release', error));
      inspection = true;
    }
  }

  if (inspection) {
    return {
      status: 'inspection-required', publication,
      durability: publication === 'published' ? (synced ? 'confirmed' : 'incomplete') : 'unknown',
      ...(snapshotId && { snapshotId }), ...(lease && { operationId: lease.operationId }), issues,
    };
  }
  if (publication === 'published' && snapshotId) {
    return synced ? { status: 'published', snapshotId }
      : { status: 'published-durability-incomplete', snapshotId, issues };
  }
  return { status: 'not-published', issues };
}
