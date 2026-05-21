import { uuid } from '@domain/function/uuid.helper';
import { PredictionType } from '@domain/model/prediction.model';

/**
 * `POST /user/predictions/place` — creates or updates a prediction.
 *
 * `payload` is the typed payload encoded as the JSON string the backend
 * expects (see `serializePayload` in `prediction.model`).
 */
export interface PlacePrediction {
  id: string;
  leagueId: string;
  type: PredictionType;
  payload: string;
}

export function emptyPlacePrediction(): PlacePrediction {
  return { id: uuid(), leagueId: '', type: 'match_exact', payload: '' };
}

/** `POST /user/predictions/joker/{leagueId}` — flag a prediction as joker (PRO). */
export interface MarkJokerOnPrediction {
  leagueId: string;
  predictionId: string;
}

export function emptyMarkJokerOnPrediction(): MarkJokerOnPrediction {
  return { leagueId: '', predictionId: '' };
}
