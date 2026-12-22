import { randomBytes } from 'node:crypto';
import { lstat, opendir, readFile, rename, type FileHandle } from 'node:fs/promises';
import { dirname, isAbsolute, relative, sep } from 'node:path';
import { validateFirebaseExport } from '../adapters/firebase/export-metadata.ts';
import { GuardianError, type ErrorCode, type ExitCode } from '../domain/errors.ts';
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
import { acquireStoreLock, inspectStoreLock, lockName, StoreLocked, type StoreLease } from './lock.ts';

const stagingName = 'staging';
const snapshotsName = 'snapshots';
const exportName = 'export';
const manifestName = 'manifest.json';

export interface SnapshotRequest {
  readonly storeRoot: string;
  readonly exportRoot: string;
  readonly projectId: string;
  // Describe the completed source export using evidence supplied by the caller.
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

export async function rejectOverlap(first: Directory, second: Directory): Promise<void> {
  if (nested(first.path, second.path) || nested(second.path, first.path)) throw new GuardianError('UNSAFE_PATH');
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

async function readSnapshotHeader(
  snapshot: Directory,
  location: 'staged' | 'published',
) {
  const before = await assertDirectory(snapshot);
  if (location === 'published') requireUnchanged(snapshot.stats, before);
  const names = await inspectDirectoryNames(snapshot, [manifestName, exportName]);
  requireUnchanged(before, await assertDirectory(snapshot));
  if (!names.has(manifestName)) throw new GuardianError('MANIFEST_INVALID');
  const manifestPath = childPath(snapshot, manifestName);
  const start = await lstat(manifestPath, { bigint: true });
  const { bytes } = await readRootedFile(snapshot.path, manifestName, LIMITS.manifestBytes, 'UNSAFE_FILESYSTEM_ENTRY');
  requireUnchanged(start, await lstat(manifestPath, { bigint: true }));
  const manifest = parseManifest(bytes);
  if (!names.has(exportName)) {
    requireUnchanged(before, await assertDirectory(snapshot));
    throw new GuardianError('INVENTORY_MISMATCH');
  }
  const exported = await openChildDirectory(snapshot, exportName);
  async function assertHeaderUnchanged(): Promise<void> {
    requireUnchanged(before, await assertDirectory(snapshot));
    requireUnchanged(start, await lstat(manifestPath, { bigint: true }));
    requireUnchanged(exported.stats, await assertDirectory(exported));
  }
  return { manifest, exported, bytes, assertHeaderUnchanged };
}

async function checkSnapshot(
  snapshot: Directory,
  onChunk: () => void | Promise<void>,
  check: () => void,
  location: 'staged' | 'published',
) {
  const { manifest, exported, bytes, assertHeaderUnchanged } = await readSnapshotHeader(snapshot, location);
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
    if (!Buffer.from(bytes).equals(reread.bytes)) {
      await assertHeaderUnchanged();
      throw new GuardianError('INVENTORY_MISMATCH');
    }
    await assertHeaderUnchanged();
  }
  await assertVerifiedContents();
  requireMatchingInventory(manifest.files, files);
  return { manifest, tree, assertVerifiedContents };
}

function cancellation(signal?: AbortSignal): () => void {
  return () => {
    if (signal?.aborted) throw new GuardianError('CANCELLED');
  };
}

async function publishedDirectory(root: Directory): Promise<Directory | undefined> {
  const observed = { path: root.path, stats: await assertDirectory(root) };
  const names = await inspectDirectoryNames(observed, [lockName, snapshotsName, stagingName]);
  const published = await findPublishedDirectory(observed, snapshotsName);
  if (!published && names.has(snapshotsName)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  return published;
}

async function publishedGeneration(root: Directory, snapshotId: string): Promise<Directory> {
  const published = await publishedDirectory(root);
  const snapshot = published && await findPublishedDirectory(published, snapshotId);
  if (!snapshot) throw new GuardianError('SNAPSHOT_MISSING');
  return snapshot;
}

async function verifyUnderLease(root: Directory, snapshotId: string, check: () => void) {
  check();
  const snapshot = await publishedGeneration(root, snapshotId);
  const verified = await checkSnapshot(snapshot, check, check, 'published');
  if (verified.manifest.snapshotId !== snapshotId) throw new GuardianError('MANIFEST_INVALID');
  check();
  return verified;
}

async function withStoreLease<T>(
  rootPath: string,
  check: () => void,
  execute: (root: Directory, lease: StoreLease) => Promise<T>,
): Promise<T> {
  try {
    check();
    const root = await openPrivateDirectory(rootPath);
    check();
    const lease = await acquireStoreLock(root);
    let primary: GuardianError | undefined;
    try {
      return await execute(root, lease);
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

/** Structural and file-set integrity under a trusted store lock. */
export async function verifyPublishedSnapshot(
  rootPath: string,
  snapshotId: string,
  signal?: AbortSignal,
): Promise<SnapshotManifestV1> {
  if (!isSnapshotId(snapshotId)) throw new GuardianError('UNSAFE_PATH');
  const check = cancellation(signal);
  return withStoreLease(rootPath, check, async (root) => (await verifyUnderLease(root, snapshotId, check)).manifest);
}

async function boundedNames(directory: Directory, valid: (name: string) => boolean, limit: number, check: () => void) {
  requireUnchanged(directory.stats, await assertDirectory(directory));
  const names: string[] = [];
  for await (const entry of await opendir(directory.path)) {
    check();
    if (!valid(entry.name)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    if (names.length === limit) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
    names.push(entry.name);
  }
  requireUnchanged(directory.stats, await assertDirectory(directory));
  return names.sort();
}

export async function listPublishedSnapshots(rootPath: string, limit: number, signal?: AbortSignal) {
  const check = cancellation(signal);
  return withStoreLease(rootPath, check, async (root, lease) => {
    const opening = await assertDirectory(root);
    const published = await publishedDirectory(root);
    const snapshots = [];
    const recheck: (() => Promise<void>)[] = [];
    if (published) {
      for (const snapshotId of await boundedNames(published, isSnapshotId, limit, check)) {
        check();
        const snapshot = await findPublishedDirectory(published, snapshotId);
        if (!snapshot) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
        const { manifest, assertHeaderUnchanged } = await readSnapshotHeader(snapshot, 'published');
        if (manifest.snapshotId !== snapshotId) throw new GuardianError('MANIFEST_INVALID');
        snapshots.push({
          snapshotId, completedAt: manifest.completedAt, projectId: manifest.projectId,
          structure: 'manifest-and-layout-checked', integrity: 'not-verified', nativeRecovery: 'not-qualified',
        });
        recheck.push(assertHeaderUnchanged);
      }
      for (const assertHeaderUnchanged of recheck) {
        check();
        await assertHeaderUnchanged();
      }
      requireUnchanged(published.stats, await assertDirectory(published));
    }
    requireUnchanged(opening, await assertDirectory(root));
    await lease.assertOwned();
    check();
    return snapshots;
  });
}

export async function inspectStore(root: Directory, limit: number, signal?: AbortSignal) {
  const check = cancellation(signal);
  check();
  const observed = { path: root.path, stats: await assertDirectory(root) };
  const names = await inspectDirectoryNames(observed, [lockName, snapshotsName, stagingName]);
  const lock = await inspectStoreLock(observed);
  const staging = await findPublishedDirectory(observed, stagingName);
  if (!staging && names.has(stagingName)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  const published = await findPublishedDirectory(observed, snapshotsName);
  if (!published && names.has(snapshotsName)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  if (staging && published && sameIdentity(staging.stats, published.stats)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  let pendingStages = 0;
  if (staging) {
    const stages = await boundedNames(staging, (name) => name.length === 32 && /^[a-f0-9]{32}$/.test(name), limit, check);
    for (const stage of stages) {
      check();
      if (!await findPublishedDirectory(staging, stage)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    }
    pendingStages = stages.length;
  }
  requireUnchanged(observed.stats, await assertDirectory(observed));
  return { lock, pendingStages, publishedNamespace: published ? 'present' : 'absent' };
}

export async function previewBackup(source: Directory, signal?: AbortSignal) {
  const check = cancellation(signal);
  const metadata = await validateFirebaseExport(source.path);
  const tree = await scanExport(source, check);
  await assertExportUnchanged(tree, check);
  return metadata;
}

interface RestoreRequest {
  readonly root: Directory;
  readonly parent: Directory;
  readonly name: string;
  readonly snapshotId: string;
  readonly projectId: string;
  readonly signal?: AbortSignal;
}

type PreparationIssue = { readonly code: ErrorCode; readonly exitCode: Exclude<ExitCode, 0> };
type PreparationStep = 'lock' | 'verify' | 'destination' | 'copy' | 'check-copy' | 'expose'
  | 'confirm-exposure' | 'cleanup' | 'release';

type PreparationResult = {
  readonly status: 'not-prepared' | 'prepared' | 'inspection-required';
  readonly preparation: 'not-prepared' | 'prepared' | 'unknown';
  readonly lock: 'released' | 'not-acquired' | 'occupied' | 'unconfirmed' | 'retained';
  readonly issues: readonly (PreparationIssue & { readonly step: PreparationStep })[];
};

async function restoreDestination(request: RestoreRequest): Promise<void> {
  if (request.name !== request.name.toLowerCase()) throw new GuardianError('UNSAFE_PATH');
  await rejectOverlap(request.root, request.parent);
  await requireVacant(request.parent, request.name);
}

export async function previewRestore(request: RestoreRequest): Promise<void> {
  const check = cancellation(request.signal);
  check();
  await restoreDestination(request);
  const snapshot = await publishedGeneration(request.root, request.snapshotId);
  const { manifest, exported, assertHeaderUnchanged } = await readSnapshotHeader(snapshot, 'published');
  if (manifest.snapshotId !== request.snapshotId) throw new GuardianError('MANIFEST_INVALID');
  if (manifest.projectId !== request.projectId) throw new GuardianError('CONFIG_INVALID');
  await validateFirebaseExport(exported.path);
  await assertHeaderUnchanged();
  check();
}

/** Hold a single store lease until the prepared copy has been independently checked and exposed. */
export async function prepareRestore(
  request: RestoreRequest,
  observe?: (step: PreparationStep) => void | Promise<void>,
): Promise<PreparationResult> {
  const check = cancellation(request.signal);
  const journal = new StagingJournal();
  const issues: (PreparationIssue & { step: PreparationStep })[] = [];
  let step: PreparationStep = 'lock';
  let lease: StoreLease | undefined;
  let lock: PreparationResult['lock'] = 'not-acquired';
  let preparation: PreparationResult['preparation'] = 'not-prepared';
  let inspect = false;

  async function at(next: PreparationStep): Promise<void> {
    step = next;
    await observe?.(next);
    if (next !== 'cleanup' && next !== 'release' && next !== 'confirm-exposure') check();
  }

  function record(error: unknown): void {
    const { code, exitCode } = filesystemError(error, 'UNSAFE_FILESYSTEM_ENTRY');
    issues.push({ step, code, exitCode });
  }

  try {
    await at('destination');
    await restoreDestination(request);
    await at('lock');
    lease = await acquireStoreLock(request.root);
    lock = 'retained';
    await at('verify');
    const verified = await verifyUnderLease(request.root, request.snapshotId, check);
    if (verified.manifest.projectId !== request.projectId) throw new GuardianError('CONFIG_INVALID');

    await at('destination');
    await lease.assertOwned();
    await restoreDestination(request);
    const reservation = await journal.directory(request.parent, request.name);
    const stage = await journal.directory(reservation, '.preparing');

    await at('copy');
    const copied = await copyExport(verified.tree, stage, journal, check, (handle) => handle.sync(), check);
    requireMatchingInventory(verified.manifest.files, copied);

    await at('check-copy');
    const populated = { path: stage.path, stats: await assertDirectory(stage) };
    const tree = await scanExport(populated, check);
    await validateFirebaseExport(stage.path);
    requireMatchingInventory(verified.manifest.files, await hashExport(tree, check, check));

    await at('expose');
    await verified.assertVerifiedContents();
    await assertExportUnchanged(tree, check);
    await requireVacant(reservation, exportName);
    await lease.assertOwned();
    const destination = childPath(reservation, exportName);
    check();
    try {
      // The reservation was created exclusively. Cooperating operations cannot populate it.
      await rename(stage.path, destination);
    } catch (error) {
      preparation = 'unknown';
      try {
        await assertDirectory(reservation);
        const old = await statIfPresent(stage.path);
        const current = await statIfPresent(destination);
        if (old?.isDirectory() && sameIdentity(stage.stats, old) && (!current || !sameIdentity(stage.stats, current))) {
          preparation = 'not-prepared';
        }
      } catch {
        // Retain the reservation and lease when the rename outcome cannot be reconciled.
      }
      throw error;
    }
    preparation = 'unknown';
    await at('confirm-exposure');
    const reservationBefore = await assertDirectory(reservation);
    const names = await inspectDirectoryNames(reservation, [exportName]);
    if (!names.has(exportName)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
    const exposed = await openChildDirectory(reservation, exportName);
    await assertExportUnchanged(tree, () => {}, exposed.path);
    requireUnchanged(exposed.stats, await assertDirectory(exposed));
    requireUnchanged(reservationBefore, await assertDirectory(reservation));
    preparation = 'prepared';
  } catch (error) {
    record(error);
    if (error instanceof StoreLocked) lock = error.state;
    inspect = preparation === 'unknown' || lock === 'unconfirmed';
  }

  if (lease && !inspect) {
    if (preparation === 'not-prepared') {
      try {
        await at('cleanup');
        await lease.assertOwned();
        await journal.clean();
      } catch (error) {
        record(error);
        if (error instanceof StoreLocked) lock = error.state;
        inspect = true;
      }
    }
    // If ownership itself was lost, leave the lock and the operation's remnants for inspection.
    if (lock !== 'unconfirmed') {
      try {
        await at('release');
        await lease.release();
        lock = 'released';
      } catch (error) {
        record(error);
        lock = 'unconfirmed';
        inspect = true;
      }
    }
  }

  return { status: inspect ? 'inspection-required' : preparation === 'prepared' ? 'prepared' : 'not-prepared',
    preparation, lock, issues };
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
