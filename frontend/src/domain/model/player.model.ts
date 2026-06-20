import { uuid } from '@domain/function/uuid.helper';

/**
 * A player on a tournament team.
 *
 * `tournamentGoals` and `tournamentAssists` are running counters maintained
 * by the ingestion layer and used by the top-scorer / top-assister scoring.
 */
export interface Player {
  id: string;
  externalId: string;
  name: string;
  position?: string;
  teamId: string;
  tournamentGoals: number;
  tournamentAssists: number;
  /** Competition this player belongs to (WC | PD | CL) — for per-league scoping. */
  competitionCode?: string;
}

export function emptyPlayer(): Player {
  return {
    id: uuid(),
    externalId: '',
    name: '',
    teamId: '',
    tournamentGoals: 0,
    tournamentAssists: 0,
  };
}

/** Sort by goals descending; ties broken by assists then name. */
export function compareByGoalsDesc(a: Player, b: Player): number {
  if (a.tournamentGoals !== b.tournamentGoals) return b.tournamentGoals - a.tournamentGoals;
  if (a.tournamentAssists !== b.tournamentAssists) return b.tournamentAssists - a.tournamentAssists;
  return a.name.localeCompare(b.name);
}
