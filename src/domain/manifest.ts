import { GuardianError } from './errors.ts';
import { FIREBASE_FORMAT, requireFirebaseVersions } from './firebase-format.ts';
import { guardianVersionPattern } from './guardian-version.ts';
import { validateInventory, type InventoryEntry } from './inventory.ts';
import { boundedJson } from './json.ts';
import { LIMITS } from './limits.ts';
import { demoProjectId, strictObject } from './validation.ts';

export interface SnapshotManifestV1 {
  readonly schemaVersion: 1;
  readonly snapshotId: string;
  readonly completedAt: string;
  readonly projectId: string;
  readonly scope: 'firestore-default-native';
  readonly producer: {
    readonly guardianVersion: string;
    readonly nodeVersion: string;
    readonly javaVersion: string;
    readonly firebaseCliVersion: typeof FIREBASE_FORMAT.cliVersion;
    readonly firestoreEmulatorVersion: typeof FIREBASE_FORMAT.firestoreVersion;
  };
  readonly files: readonly InventoryEntry[];
}

const invalid = 'MANIFEST_INVALID';
const timestampSyntax = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function utcTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !timestampSyntax.test(value)) return false;
  const time = new Date(value);
  return Number.isFinite(time.getTime()) && time.toISOString() === value;
}

export function isSnapshotId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const parts = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z-[0-9a-f]{16}$/.exec(value);
  if (!parts) return false;
  const [, year, month, day, hour, minute, second] = parts;
  return utcTimestamp(year + '-' + month + '-' + day + 'T' + hour + ':' + minute + ':' + second + '.000Z');
}

function version(value: unknown, grammar: RegExp): string {
  if (typeof value !== 'string') throw new GuardianError(invalid);
  if (value.length > LIMITS.versionLength) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  if (!grammar.test(value)) throw new GuardianError(invalid);
  return value;
}

function validateProducer(value: unknown): SnapshotManifestV1['producer'] {
  const producer = strictObject(
    value, ['guardianVersion', 'nodeVersion', 'javaVersion', 'firebaseCliVersion', 'firestoreEmulatorVersion'], invalid,
  );
  requireFirebaseVersions(producer.firebaseCliVersion, producer.firestoreEmulatorVersion, invalid);
  return {
    guardianVersion: version(producer.guardianVersion, guardianVersionPattern),
    nodeVersion: version(producer.nodeVersion, /^(?:24|26)\.\d+\.\d+$/),
    javaVersion: version(producer.javaVersion, /^25(?:\.\d+){0,3}(?:\+\d+)?$/),
    firebaseCliVersion: FIREBASE_FORMAT.cliVersion,
    firestoreEmulatorVersion: FIREBASE_FORMAT.firestoreVersion,
  };
}

export function validateManifest(value: unknown): SnapshotManifestV1 {
  const manifest = strictObject(
    value, ['schemaVersion', 'snapshotId', 'completedAt', 'projectId', 'scope', 'producer', 'files'], invalid,
  );
  if (
    manifest.schemaVersion !== 1 || manifest.scope !== 'firestore-default-native'
    || !isSnapshotId(manifest.snapshotId) || !utcTimestamp(manifest.completedAt)
  ) {
    throw new GuardianError(invalid);
  }
  const projectId = demoProjectId(manifest.projectId, invalid);
  const producer = validateProducer(manifest.producer);
  const files = validateInventory(manifest.files);
  const envelope = files.find((file) => file.path === FIREBASE_FORMAT.envelopePath);
  const binary = files.find((file) => file.path === FIREBASE_FORMAT.binaryMetadataPath);
  if (
    !envelope || envelope.bytes === 0 || envelope.bytes > LIMITS.firebaseMetadataBytes
    || !binary || binary.bytes === 0
    || files.some(({ path }) => path !== FIREBASE_FORMAT.envelopePath && !path.startsWith(FIREBASE_FORMAT.firestorePath + '/'))
  ) {
    throw new GuardianError(invalid);
  }
  return {
    schemaVersion: 1,
    snapshotId: manifest.snapshotId,
    completedAt: manifest.completedAt,
    projectId,
    scope: manifest.scope,
    producer,
    files,
  };
}

export function parseManifest(bytes: Uint8Array): SnapshotManifestV1 {
  return validateManifest(boundedJson(bytes, LIMITS.manifestBytes, invalid, ['schemaVersion', 'bytes']));
}
