import { uuid } from '@domain/function/uuid.helper';
import { Example } from '@domain/model/example/example.model';

/**
 * Command sent to the backend to create an Example.
 *
 * Convention:
 *  - Plain interface, never a class.
 *  - `id: string` populated client-side with `uuid()`.
 *  - Factory functions at the bottom: `empty...()` and `...FromEntity()`.
 */
export interface CreateExample {
  id: string;
  name: string;
  value: number;
}

export function emptyCreateExample(): CreateExample {
  return { id: uuid(), name: '', value: 0 };
}

export function createExampleFromEntity(example: Example): CreateExample {
  return { id: example.id, name: example.name, value: example.value };
}
