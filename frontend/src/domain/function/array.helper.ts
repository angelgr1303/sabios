import { isEqual } from 'lodash-es';

export interface HasId {
  id: string;
}

/**
 * Merges an incoming array into a current array by `id`, preserving order of the
 * first-seen entries and replacing existing ones with the newer versions.
 */
export function mergeArrays<T extends HasId>(current: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  current.forEach((item) => map.set(item.id, item));
  incoming.forEach((item) => map.set(item.id, item));
  return Array.from(map.values());
}

/**
 * Pushes `item` to `current` if it doesn't exist (by id), otherwise replaces it.
 */
export function pushOrReplace<T extends HasId>(current: T[], item: T): T[] {
  const index = current.findIndex((x) => x.id === item.id);
  if (index === -1) return [...current, item];
  const next = current.slice();
  next[index] = item;
  return next;
}

/** Finds the first element matching the predicate, returns `null` if not found. */
export function findBy<T>(items: T[], predicate: (item: T) => boolean): T | null {
  return items.find(predicate) ?? null;
}

/** Filters elements using a predicate (convenience wrapper). */
export function filterBy<T>(items: T[], predicate: (item: T) => boolean): T[] {
  return items.filter(predicate);
}

/** Maps to a new array (convenience wrapper). */
export function mapBy<T, R>(items: T[], mapper: (item: T) => R): R[] {
  return items.map(mapper);
}

/** Returns unique items by a key function. Keeps the first occurrence. */
export function uniqueBy<T, K>(items: T[], keyFn: (item: T) => K): T[] {
  const seen = new Set<K>();
  const result: T[] = [];
  for (const item of items) {
    const key = keyFn(item);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

/** Returns the first element of an array, or `null`. */
export function firstElement<T>(items: T[]): T | null {
  return items.length > 0 ? items[0] : null;
}

/** Sorts a copy of the array by `createdAt` field descending. */
export function sortByCreatedAtDesc<T extends { createdAt: string | Date }>(items: T[]): T[] {
  return items.slice().sort((a, b) => {
    const dateA = new Date(a.createdAt).getTime();
    const dateB = new Date(b.createdAt).getTime();
    return dateB - dateA;
  });
}

/** Spanish-aware string comparator (uses `Intl.Collator`). */
export function compareEs(a: string, b: string): number {
  return new Intl.Collator('es', { sensitivity: 'base' }).compare(a, b);
}

/** Sorts an array of strings using the Spanish collator. */
export function sortEs(items: string[]): string[] {
  return items.slice().sort(compareEs);
}

export { isEqual };
