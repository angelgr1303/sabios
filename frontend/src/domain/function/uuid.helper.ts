import { v4 as uuidv4 } from 'uuid';

/** Generates a RFC4122 v4 UUID. Used for client-side ID generation of commands/entities. */
export function uuid(): string {
  return uuidv4();
}
