import { GuardianError, type ErrorCode } from './errors.ts';

export function strictObject(
  value: unknown,
  keys: readonly string[],
  errorCode: ErrorCode,
): Record<string, unknown> {
  if (
    typeof value !== 'object' || value === null
    || Object.getPrototypeOf(value) !== Object.prototype
    || Reflect.ownKeys(value).length !== keys.length
    || keys.some((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value');
    })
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
