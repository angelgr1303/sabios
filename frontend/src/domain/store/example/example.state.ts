import { Example } from '@domain/model/example/example.model';

export interface ExampleState {
  items: Example[];
}

export function emptyExampleState(): ExampleState {
  return { items: [] };
}
