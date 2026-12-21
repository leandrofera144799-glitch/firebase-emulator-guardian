import { GuardianError } from '../../domain/errors.ts';
import { FIREBASE_FORMAT, requireFirebaseVersions } from '../../domain/firebase-format.ts';
import { boundedJson } from '../../domain/json.ts';
import { LIMITS } from '../../domain/limits.ts';
import { relativePath, type RelativePath } from '../../domain/relative-path.ts';
import { strictObject } from '../../domain/validation.ts';
import { inspectRootedFile, readRootedFile } from '../../filesystem/rooted-file.ts';

export interface FirebaseExportMetadata {
  readonly version: typeof FIREBASE_FORMAT.cliVersion;
  readonly firestore: {
    readonly version: typeof FIREBASE_FORMAT.firestoreVersion;
    readonly path: RelativePath;
    readonly metadata_file: RelativePath;
  };
}

export function parseFirebaseMetadata(bytes: Uint8Array): FirebaseExportMetadata {
  const invalid = 'FIREBASE_METADATA_INVALID';
  const envelope = strictObject(boundedJson(bytes, LIMITS.firebaseMetadataBytes, invalid), ['version', 'firestore'], invalid);
  const firestore = strictObject(envelope.firestore, ['version', 'path', 'metadata_file'], invalid);
  requireFirebaseVersions(envelope.version, firestore.version, invalid);
  if (typeof firestore.path !== 'string' || typeof firestore.metadata_file !== 'string') {
    throw new GuardianError(invalid);
  }
  const path = relativePath(firestore.path);
  const metadataFile = relativePath(firestore.metadata_file);
  if (path !== FIREBASE_FORMAT.firestorePath || metadataFile !== FIREBASE_FORMAT.binaryMetadataPath) {
    throw new GuardianError(invalid);
  }
  return {
    version: FIREBASE_FORMAT.cliVersion,
    firestore: { version: FIREBASE_FORMAT.firestoreVersion, path, metadata_file: metadataFile },
  };
}

export async function validateFirebaseExport(exportRoot: string): Promise<FirebaseExportMetadata> {
  const envelope = await readRootedFile(exportRoot, FIREBASE_FORMAT.envelopePath, LIMITS.firebaseMetadataBytes, 'FIREBASE_METADATA_MISSING');
  const metadata = parseFirebaseMetadata(envelope.bytes);
  const binary = await inspectRootedFile(exportRoot, metadata.firestore.metadata_file, 'FIREBASE_BINARY_METADATA_MISSING');
  if (binary.stats.size === 0) throw new GuardianError('FIREBASE_BINARY_METADATA_INVALID');
  if (binary.stats.size > LIMITS.inventoryBytes) throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  return metadata;
}
