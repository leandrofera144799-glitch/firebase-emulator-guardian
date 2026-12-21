import { constants } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { basename, delimiter, isAbsolute, join } from 'node:path';
import { validateFirebaseExport } from '../adapters/firebase/export-metadata.ts';
import { loadConfig } from '../config/config.ts';
import { GuardianError, type ErrorCode } from '../domain/errors.ts';
import { FIREBASE_FORMAT } from '../domain/firebase-format.ts';
import { boundedJson } from '../domain/json.ts';
import { LIMITS } from '../domain/limits.ts';
import { pathsOverlap, relativePath, type RelativePath } from '../domain/relative-path.ts';
import { filesystemError, openChildDirectory, openPrivateDirectory, sameIdentity, type Directory } from '../filesystem/rooted-directory.ts';
import { readRootedFile } from '../filesystem/rooted-file.ts';
import { StoreLocked } from '../store/lock.ts';
import {
  inspectStore, listPublishedSnapshots, prepareRestore, previewBackup, previewRestore, publishSnapshot, rejectOverlap,
  SnapshotVerificationReleaseError, verifyPublishedSnapshot,
} from '../store/snapshot-store.ts';
import { maxListEntries, recoveryDirectory, type Operation } from './arguments.ts';

type Diagnostic = ReturnType<typeof diagnostic>;
export type Outcome = { readonly result?: object; readonly diagnostic?: Diagnostic };
interface Context { readonly cwd: string; readonly signal?: AbortSignal }

export function diagnostic(error: GuardianError) {
  // Reconstruct the public message. Subclasses and causes can contain private details.
  const { code, exitCode, message } = new GuardianError(error.code);
  return {
    code, exitCode, message,
    ...(error instanceof StoreLocked && { state: error.state }),
    ...(error instanceof SnapshotVerificationReleaseError && {
      verification: { code: error.verification.code, exitCode: error.verification.exitCode },
    }),
  };
}

function fromCode(code: ErrorCode): Diagnostic {
  return diagnostic(new GuardianError(code));
}

async function privateChild(base: Directory, path: RelativePath): Promise<Directory> {
  let directory = base;
  for (const segment of path.split('/')) directory = await openChildDirectory(directory, segment);
  const checked = await openPrivateDirectory(directory.path);
  // The opened path is still confined to the selected directory chain.
  if (!sameIdentity(directory.stats, checked.stats)) throw new GuardianError('UNSAFE_FILESYSTEM_ENTRY');
  return checked;
}

async function firebaseConfig(base: Directory, path: RelativePath): Promise<void> {
  const { bytes } = await readRootedFile(base.path, path, LIMITS.configBytes, 'CONFIG_MISSING');
  const value = boundedJson(bytes, LIMITS.configBytes, 'CONFIG_INVALID');
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new GuardianError('CONFIG_INVALID');
}

async function commandPresence(name: 'java' | 'firebase', signal?: AbortSignal): Promise<'observed' | 'unavailable'> {
  const suffixes = process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : [''];
  const segments = (process.env.PATH ?? '').split(delimiter).slice(0, 256);
  for (const segment of segments) {
    if (signal?.aborted) throw new GuardianError('CANCELLED');
    if (!isAbsolute(segment)) continue;
    for (const suffix of suffixes) {
      const candidate = join(segment, name + suffix);
      try {
        if (!(await stat(candidate)).isFile()) continue;
        await access(candidate, constants.X_OK);
        return 'observed';
      } catch {
        continue;
      }
    }
  }
  return 'unavailable';
}

function lockBlocker(state: Awaited<ReturnType<typeof inspectStore>>['lock']): StoreLocked | undefined {
  return state === 'absent' ? undefined : new StoreLocked(state);
}

function dryRun(actions: readonly string[], revalidate: readonly string[], error?: GuardianError): Outcome {
  return {
    result: { status: 'dry-run', preconditions: error ? 'blocked' : 'observed', actions, revalidate },
    ...(error && { diagnostic: diagnostic(error) }),
  };
}

const backupActions = ['acquire store lease', 'copy and verify export in staging', 'publish one snapshot and synchronize store'];
const backupRevalidate = ['private confined roots and store lease', 'declared export completion and quiescence', 'source stability and exact staged inventory', 'publication vacancy and synchronization'];
const restoreActions = ['acquire store lease', 'verify snapshot inventory', 'reserve disposable destination', 'copy and independently verify export', 'expose verified copy'];
const restoreRevalidate = ['private confined roots and store lease', 'destination vacancy', 'snapshot stability and inventory', 'independent copy inventory'];

async function doctor(configPath: RelativePath, version: () => string, { cwd, signal }: Context): Promise<Outcome> {
  const firebase = await commandPresence('firebase', signal);
  const java = await commandPresence('java', signal);
  const toolchain = {
    guardian: { status: 'observed', version: version() },
    node: { status: /^(24|26)\./.test(process.versions.node) ? 'observed' : 'incompatible', version: process.versions.node },
    java: { availability: java, version: 'unavailable', expectedMajor: 25 },
    firebaseCli: { availability: firebase, version: 'unavailable', expected: FIREBASE_FORMAT.cliVersion },
    firestoreEmulator: { version: 'unavailable', expected: FIREBASE_FORMAT.firestoreVersion },
  };
  const result = {
    status: 'diagnosed', toolchain, nativeRecovery: 'not-qualified', platform: process.platform,
    linuxFirestoreQualification: 'blocked-historical-artifact-http-403',
    filesystemPolicy: 'local-private-cooperating-writers',
    exportProvenance: 'operator-declared-and-envelope-checked-during-backup',
  };
  const configuration = await doctorCheck(async () => {
    const workspace = await openPrivateDirectory(cwd);
    const { config, directory } = await loadConfig(workspace.path, configPath);
    return { config, base: await openPrivateDirectory(directory) };
  });
  if ('error' in configuration) return { result: { ...result, configuration: configuration.error.code },
    diagnostic: diagnostic(configuration.error) };
  const { config, base } = configuration.value;
  const firebaseFile = await doctorCheck(() => firebaseConfig(base, config.firebaseConfig));
  const store = await doctorCheck(async () => inspectStore(await privateChild(base, config.backupRoot), maxListEntries, signal));
  const blocker = ('error' in store ? store.error : lockBlocker(store.value.lock))
    ?? ('error' in firebaseFile ? firebaseFile.error : undefined);
  return { result: { ...result, configuration: 'valid',
    store: 'error' in store ? store.error.code : store.value,
    firebaseConfig: 'error' in firebaseFile ? firebaseFile.error.code : 'valid' },
  ...(blocker && { diagnostic: diagnostic(blocker) }) };
}

async function doctorCheck<T>(check: () => Promise<T>): Promise<{ value: T } | { error: GuardianError }> {
  try {
    return { value: await check() };
  } catch (error) {
    return { error: filesystemError(error) };
  }
}

export async function execute(operation: Operation, version: () => string, context: Context): Promise<Outcome> {
  const { signal } = context;
  const options = signal ? { signal } : {};
  const plan = operation.command === 'backup' ? [backupActions, backupRevalidate] as const
    : operation.command === 'restore' ? [restoreActions, restoreRevalidate] as const : undefined;
  const isDry = 'dryRun' in operation && operation.dryRun;
  try {
    if (signal?.aborted) throw new GuardianError('CANCELLED');
    if (operation.command === 'doctor') return await doctor(operation.config, version, context);
    const workspace = await openPrivateDirectory(context.cwd);
    const { config, directory } = await loadConfig(workspace.path, operation.config);
    const reserved = relativePath(recoveryDirectory);
    const storeOverlapsRecovery = pathsOverlap(config.backupRoot, reserved);
    if (operation.command === 'backup' && storeOverlapsRecovery) throw new GuardianError('UNSAFE_PATH');
    const base = await openPrivateDirectory(directory);
    const store = await privateChild(base, config.backupRoot);
    const configName = relativePath(basename(operation.config));

    switch (operation.command) {
      case 'backup': {
        if (config.projectId !== operation.project) throw new GuardianError('CONFIG_INVALID');
        if ([config.backupRoot, config.firebaseConfig, configName, reserved].some((path) => pathsOverlap(path, operation.source))) {
          throw new GuardianError('UNSAFE_PATH');
        }
        const source = await privateChild(base, operation.source);
        await firebaseConfig(base, config.firebaseConfig);
        // G2-C repeats the live overlap and export checks within the publication transaction.
        await rejectOverlap(store, source);
        const envelope = isDry ? await previewBackup(source, signal) : await validateFirebaseExport(source.path);
        const provenance = {
          guardian: { status: 'observed', version: version() },
          node: { status: 'observed', version: process.versions.node },
          java: { status: 'declared', version: operation.java },
          firebaseCli: { status: 'verified-in-envelope', version: envelope.version, runtime: 'unavailable' },
          firestoreEmulator: { status: 'verified-in-envelope', version: envelope.firestore.version, runtime: 'unavailable' },
          exportCompletion: 'declared',
          sourceQuiescence: 'declared',
        };
        if (isDry) {
          const inspection = await inspectStore(store, maxListEntries, signal);
          const outcome = dryRun(backupActions, backupRevalidate, lockBlocker(inspection.lock));
          return { ...outcome, result: { ...outcome.result, provenance } };
        }
        const published = await publishSnapshot({
          storeRoot: store.path, exportRoot: source.path, projectId: operation.project,
          sourceProducer: {
            javaVersion: operation.java, firebaseCliVersion: envelope.version, firestoreEmulatorVersion: envelope.firestore.version,
          },
          ...options,
        });
        switch (published.status) {
          case 'published':
            return { result: { ...published, publication: 'published', durability: 'confirmed', provenance } };
          case 'published-durability-incomplete':
            return { result: { ...published, publication: 'published', durability: 'incomplete', provenance },
              diagnostic: fromCode(published.issues[0]?.code ?? 'IO_FAILED') };
          case 'not-published':
            return { result: { ...published, publication: 'not-published', durability: 'unknown', provenance },
              diagnostic: published.issues[0]?.code === 'STORE_LOCKED'
                ? diagnostic(new StoreLocked('occupied')) : fromCode(published.issues[0]?.code ?? 'IO_FAILED') };
          case 'inspection-required': {
            const lockUnconfirmed = published.issues.some(({ code }) => code === 'STORE_LOCKED');
            const { status, publication, durability, snapshotId, issues } = published;
            // The internal operation ID doubles as the owner token and stays on disk.
            return { result: { status, publication, durability, snapshotId, issues, provenance },
              diagnostic: lockUnconfirmed ? diagnostic(new StoreLocked('unconfirmed')) : fromCode('IO_FAILED') };
          }
        }
        break;
      }
      case 'list': {
        const snapshots = await listPublishedSnapshots(store.path, operation.limit, signal);
        return { result: { status: 'listed', limit: operation.limit, snapshots } };
      }
      case 'verify': {
        const manifest = await verifyPublishedSnapshot(store.path, operation.snapshot, signal);
        return { result: { status: 'verified', snapshotId: manifest.snapshotId,
          files: manifest.files.length, integrity: 'verified-against-manifest', nativeRecovery: 'not-qualified' } };
      }
      case 'restore': {
        if (storeOverlapsRecovery || [config.firebaseConfig, configName].some((path) => pathsOverlap(path, reserved))) {
          throw new GuardianError('UNSAFE_PATH');
        }
        const parent = await privateChild(base, reserved);
        await rejectOverlap(store, parent);
        const request = {
          root: store, parent, name: basename(operation.destination), snapshotId: operation.snapshot,
          projectId: config.projectId, ...options,
        };
        if (isDry) {
          const inspection = await inspectStore(store, maxListEntries, signal);
          const blocker = lockBlocker(inspection.lock);
          if (!blocker) await previewRestore(request);
          return dryRun(restoreActions, restoreRevalidate, blocker);
        }
        const prepared = await prepareRestore(request);
        const result = { ...prepared, snapshotId: operation.snapshot,
          integrity: prepared.preparation === 'prepared' ? 'verified-against-manifest' : 'unconfirmed',
          nativeRecovery: 'not-qualified' };
        if (prepared.status === 'prepared') return { result };
        if (prepared.lock === 'unconfirmed' || prepared.lock === 'occupied') {
          return { result, diagnostic: diagnostic(new StoreLocked(prepared.lock)) };
        }
        return { result, diagnostic: fromCode(prepared.status === 'inspection-required' ? 'IO_FAILED'
          : prepared.issues[0]?.code ?? 'IO_FAILED') };
      }
    }
    throw new GuardianError('INTERNAL_ERROR');
  } catch (error) {
    const failure = filesystemError(error);
    if (isDry && plan) return dryRun(...plan, failure);
    if (operation.command === 'backup') return {
      result: { status: 'not-published', publication: 'not-published', durability: 'unknown',
        issues: [{ step: 'preflight', code: failure.code }] },
      diagnostic: diagnostic(failure),
    };
    return { diagnostic: diagnostic(failure) };
  }
}
