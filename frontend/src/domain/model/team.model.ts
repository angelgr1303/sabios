import { uuid } from '@domain/function/uuid.helper';

/**
 * One of the 32 national teams in the tournament.
 *
 * `groupKey` is `'A'`...`'H'` during the group stage and may be empty for
 * legacy records. Read-mostly — populated by ingestion.
 */
export interface Team {
  id: string;
  externalId: string;
  code: string;
  name: string;
  crestUrl?: string;
  groupKey: string;
  tournamentId: string;
}

export function emptyTeam(): Team {
  return {
    id: uuid(),
    externalId: '',
    code: '',
    name: '',
    groupKey: '',
    tournamentId: '',
  };
}

export function isInGroup(team: Team, group: string): boolean {
  return team.groupKey === group;
}
