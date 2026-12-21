import { basename, dirname } from 'node:path';
import { GuardianError } from '../domain/errors.ts';
import { boundedJson } from '../domain/json.ts';
import { LIMITS } from '../domain/limits.ts';
import { pathsOverlap, relativePath, type RelativePath } from '../domain/relative-path.ts';
import { demoProjectId, strictObject } from '../domain/validation.ts';
import { readRootedFile } from '../filesystem/rooted-file.ts';

export interface GuardianConfigV1 {
  readonly schemaVersion: 1;
  readonly projectId: string;
  readonly firebaseConfig: RelativePath;
  readonly backupRoot: RelativePath;
}

export function validateConfig(value: unknown): GuardianConfigV1 {
  const config = strictObject(value, ['schemaVersion', 'projectId', 'firebaseConfig', 'backupRoot'], 'CONFIG_INVALID');
  if (config.schemaVersion !== 1) throw new GuardianError('CONFIG_INVALID');
  const projectId = demoProjectId(config.projectId, 'CONFIG_INVALID');
  const firebaseConfig = relativePath(config.firebaseConfig);
  const backupRoot = relativePath(config.backupRoot);
  if (pathsOverlap(firebaseConfig, backupRoot)) throw new GuardianError('CONFIG_INVALID');
  return { schemaVersion: 1, projectId, firebaseConfig, backupRoot };
}

export async function loadConfig(
  workspaceRoot: string,
  configPath: string = 'guardian.json',
): Promise<{ readonly config: GuardianConfigV1; readonly directory: string }> {
  const file = await readRootedFile(workspaceRoot, configPath, LIMITS.configBytes, 'CONFIG_MISSING');
  const config = validateConfig(boundedJson(file.bytes, LIMITS.configBytes, 'CONFIG_INVALID', ['schemaVersion']));
  const name = relativePath(basename(file.path));
  if (pathsOverlap(name, config.firebaseConfig) || pathsOverlap(name, config.backupRoot)) {
    throw new GuardianError('CONFIG_INVALID');
  }
  return { config, directory: dirname(file.path) };
}
