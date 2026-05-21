import { uuid } from '@domain/function/uuid.helper';
import { MatchStage } from './match.model';

/** A tournament stage including the terminal `finished` value emitted by ingestion. */
export type TournamentStage = MatchStage | 'finished';

export const TOURNAMENT_STAGE = {
  GROUP: 'group' as TournamentStage,
  ROUND_OF_16: 'round_of_16' as TournamentStage,
  QUARTER: 'quarter' as TournamentStage,
  SEMI: 'semi' as TournamentStage,
  FINAL: 'final' as TournamentStage,
  FINISHED: 'finished' as TournamentStage,
};

/**
 * Singleton tournament aggregate (WC 2026). Created on first ingestion poll.
 */
export interface Tournament {
  id: string;
  externalId: string;
  name: string;
  startDate: string;
  endDate: string;
  currentStage: TournamentStage;
}

export function emptyTournament(): Tournament {
  return {
    id: uuid(),
    externalId: '',
    name: '',
    startDate: '',
    endDate: '',
    currentStage: 'group',
  };
}

export function isFinished(t: Tournament): boolean {
  return t.currentStage === 'finished';
}
