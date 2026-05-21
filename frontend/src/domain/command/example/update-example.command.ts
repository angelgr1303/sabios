import { Example } from '@domain/model/example/example.model';

export interface UpdateExample {
  id: string;
  name: string;
  value: number;
}

export function updateExampleFromEntity(example: Example): UpdateExample {
  return { id: example.id, name: example.name, value: example.value };
}
