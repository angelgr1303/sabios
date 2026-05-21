import { uuid } from '@domain/function/uuid.helper';
import { PredictionType } from '@domain/model/prediction.model';

/**
 * `POST /user/predictions/place` — creates or updates a prediction.
 *
 * Field names mirror the backend `PlacePredictionRequest` exactly:
 *   - `payloadJson`: the typed payload encoded as a JSON string
 *     (see `serializePayload` in `prediction.model`).
 *   - `targetId`: matchId for match-level predictions, groupKey for
 *     group-level, or null for tournament-wide ones.
 *   - `isJoker`: PRO/PLATINUM joker flag.
 */
export interface PlacePrediction {
  id: string;
  leagueId: string;
  type: PredictionType;
  targetId?: string | null;
  payloadJson: string;
  isJoker?: boolean;
}

export function emptyPlacePrediction(): PlacePrediction {
  return {
    id: uuid(),
    leagueId: '',
    type: 'match_exact',
    targetId: null,
    payloadJson: '',
    isJoker: false,
  };
}

/** `POST /user/predictions/joker/{leagueId}` — flag a prediction as joker (PRO). */
export interface MarkJokerOnPrediction {
  leagueId: string;
  predictionId: string;
}

export function emptyMarkJokerOnPrediction(): MarkJokerOnPrediction {
  return { leagueId: '', predictionId: '' };
}
