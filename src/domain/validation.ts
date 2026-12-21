import { GuardianError, type ErrorCode } from './errors.ts';

export function strictObject(
  value: unknown,
  keys: readonly string[],
  errorCode: ErrorCode,
): Record<string, unknown> {
  if (
    typeof value !== 'object' || value === null
    || Object.getPrototypeOf(value) !== Object.prototype
    || Object.keys(value).length !== keys.length
    || keys.some((key) => !Object.hasOwn(value, key))
  ) {
    throw new GuardianError(errorCode);
  }
  return value as Record<string, unknown>;
}

export function demoProjectId(value: unknown, errorCode: ErrorCode): string {
  if (typeof value !== 'string' || value.length > 30 || !/^demo-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(value)) {
    throw new GuardianError(errorCode);
  }
  return value;
}
