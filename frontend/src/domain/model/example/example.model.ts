/**
 * Example entity.
 *
 * Demonstrates the frontend model conventions:
 *  - `interface` (never `class` or `type`)
 *  - `id: string` is mandatory
 *  - String literal unions for enums (never TS `enum`)
 *  - Factory function for empty/default instances
 *  - Pure helper functions co-located in this file
 */
export interface Example {
  id: string;
  name: string;
  status: ExampleStatus;
  value: number;
  createdAt: string;
  updatedAt: string;
}

/** String literal union — extensible without a TypeScript recompile. */
export type ExampleStatus = 'draft' | 'published' | 'archived';

/** Constants mirroring the union, for safe switch/compare. */
export const EXAMPLE_STATUS = {
  DRAFT: 'draft' as ExampleStatus,
  PUBLISHED: 'published' as ExampleStatus,
  ARCHIVED: 'archived' as ExampleStatus,
};

/** Returns a blank example, useful as a form seed. */
export function emptyExample(): Example {
  return {
    id: '',
    name: '',
    status: 'draft',
    value: 0,
    createdAt: '',
    updatedAt: '',
  };
}

// --- Pure helpers ------------------------------------------------------------

export function isDraft(example: Example): boolean {
  return example.status === 'draft';
}

export function isPublished(example: Example): boolean {
  return example.status === 'published';
}

export function canEdit(example: Example): boolean {
  return example.status !== 'archived';
}
