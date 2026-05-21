import { HasId } from './array.helper';

/** Finds an entity by ID. Returns `null` if not found. */
export function byId<T extends HasId>(entities: T[], id: string | null | undefined): T | null {
  if (!id) return null;
  return entities.find((entity) => entity.id === id) ?? null;
}
