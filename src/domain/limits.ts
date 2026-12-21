export const LIMITS = {
  argumentCount: 8,
  argumentBytes: 1024,
  configBytes: 16 * 1024,
  firebaseMetadataBytes: 16 * 1024,
  manifestBytes: 4 * 1024 * 1024,
  jsonDepth: 16,
  relativePathLength: 240,
  pathSegmentLength: 120,
  pathDepth: 16,
  inventoryFiles: 10_000,
  inventoryBytes: 2 ** 40,
  versionLength: 64,
} as const;
