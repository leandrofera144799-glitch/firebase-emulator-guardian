import { GuardianError, type ErrorCode } from './errors.ts';
import { LIMITS } from './limits.ts';

export const FIREBASE_FORMAT = Object.freeze({
  cliVersion: '16.0.1',
  firestoreVersion: '1.23.0',
  envelopePath: 'firebase-export-metadata.json',
  firestorePath: 'firestore_export',
  binaryMetadataPath: 'firestore_export/firestore_export.overall_export_metadata',
});

export function requireFirebaseVersions(
  cli: unknown,
  firestore: unknown,
  invalid: ErrorCode,
): void {
  if (typeof cli !== 'string' || typeof firestore !== 'string' || !cli || !firestore) {
    throw new GuardianError(invalid);
  }
  if (cli.length > LIMITS.versionLength || firestore.length > LIMITS.versionLength) {
    throw new GuardianError('INPUT_LIMIT_EXCEEDED');
  }
  if (cli !== FIREBASE_FORMAT.cliVersion || firestore !== FIREBASE_FORMAT.firestoreVersion) {
    throw new GuardianError('FIREBASE_VERSION_UNSUPPORTED');
  }
}
