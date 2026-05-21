/** Returns `true` when the value is `null`, `undefined`, empty string, or `false`. */
export function isFalsy(value: unknown): boolean {
  return value === null || value === undefined || value === '' || value === false;
}

/** Returns `true` when the value is truthy (complement of `isFalsy`). */
export function isTruly(value: unknown): boolean {
  return !isFalsy(value);
}

/** Returns `value` if truthy, otherwise `defaultValue`. */
export function defaultIfFalsy<T>(value: T | null | undefined, defaultValue: T): T {
  return isFalsy(value) ? defaultValue : (value as T);
}
