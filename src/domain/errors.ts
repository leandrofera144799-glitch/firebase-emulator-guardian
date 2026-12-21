export const EXIT = {
  success: 0,
  invalidInput: 2,
  verification: 3,
  busy: 4,
  prerequisite: 5,
  failure: 6,
  cancelled: 130,
} as const;

const ERRORS = {
  INVALID_ARGUMENTS: [EXIT.invalidInput, 'Invalid arguments. Run with --help for usage.'],
  CONFIG_MISSING: [EXIT.invalidInput, 'The Guardian configuration file is missing.'],
  CONFIG_INVALID: [EXIT.invalidInput, 'Invalid Guardian configuration.'],
  UNSAFE_PATH: [EXIT.invalidInput, 'Use a safe relative path inside the authorized root.'],
  UNSAFE_FILESYSTEM_ENTRY: [EXIT.invalidInput, 'Expected an ordinary, unlinked entry inside the authorized root.'],
  INPUT_LIMIT_EXCEEDED: [EXIT.invalidInput, 'An input exceeds a Guardian limit.'],
  MANIFEST_INVALID: [EXIT.verification, 'Invalid Guardian snapshot manifest.'],
  SNAPSHOT_MISSING: [EXIT.verification, 'The snapshot is missing.'],
  INVENTORY_MISMATCH: [EXIT.verification, 'The observed files differ from the recorded inventory.'],
  FIREBASE_METADATA_MISSING: [EXIT.verification, 'The Firebase export metadata file is missing.'],
  FIREBASE_METADATA_INVALID: [EXIT.verification, 'Invalid Firebase export metadata.'],
  FIREBASE_BINARY_METADATA_MISSING: [EXIT.verification, 'The referenced Firestore binary metadata is missing.'],
  FIREBASE_BINARY_METADATA_INVALID: [EXIT.verification, 'The referenced Firestore binary metadata is empty.'],
  STORE_LOCKED: [EXIT.busy, 'The snapshot store is locked.'],
  FIREBASE_VERSION_UNSUPPORTED: [EXIT.prerequisite, 'Expected Firebase CLI 16.0.1 and Firestore Emulator 1.23.0.'],
  EXPORT_FAILED: [EXIT.failure, 'Firebase export failed.'],
  IO_FAILED: [EXIT.failure, 'A local filesystem operation failed.'],
  INTERNAL_ERROR: [EXIT.failure, 'Guardian encountered an unexpected error.'],
  CANCELLED: [EXIT.cancelled, 'Guardian was cancelled.'],
} as const;

export type ErrorCode = keyof typeof ERRORS;
export type ExitCode = (typeof EXIT)[keyof typeof EXIT];

export class GuardianError extends Error {
  readonly code: ErrorCode;
  readonly exitCode: Exclude<ExitCode, 0>;

  constructor(code: ErrorCode) {
    const [exitCode, message] = ERRORS[code];
    super(message);
    this.name = 'GuardianError';
    this.code = code;
    this.exitCode = exitCode;
  }
}
