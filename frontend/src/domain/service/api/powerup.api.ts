import { Injectable, inject } from '@angular/core';

import { ApiClient } from '../network/api.client';
import { CoinApi } from './coin.api';
import { PredictionApi } from './prediction.api';
import { PowerUpStore } from '@domain/store/powerup.store';
import { uuid } from '@domain/function/uuid.helper';

/** Server response to any `/user/powerups/*` POST. `cost` is the coins spent. */
interface PowerUpResult {
  id: string;
  cost: number;
  alreadyShielded?: boolean;
  /** Only on paid-place: the id of the prediction the backend creates. */
  predictionId?: string;
}

/**
 * `/user/powerups/*` API service — spend SabiCoins on power-ups.
 *
 * The backend debits coins + applies the effect AFTER_COMMIT, so every call
 * refetches the wallet (balance changed) and the league predictions (payload /
 * reveal changed). Mirrors {@link PredictionApi} conventions.
 *
 * Routes:
 *  - `POST /user/powerups/sabotage`         → spendSabotage
 *  - `POST /user/powerups/shield`           → activateShield
 *  - `POST /user/powerups/repick`           → repick
 *  - `POST /user/powerups/paid-place`       → paidPlace
 *  - `POST /user/powerups/double-or-nothing`→ doubleOrNothing
 *  - `POST /user/powerups/spy`              → spy
 */
@Injectable({ providedIn: 'root' })
export class PowerUpApi {
  private readonly api = inject(ApiClient);
  private readonly coinApi = inject(CoinApi);
  private readonly predictionApi = inject(PredictionApi);
  private readonly store = inject(PowerUpStore);

  /**
   * Change a league-mate's match prediction. `newPayload` is the already-
   * serialized replacement payload JSON (same wire format as a normal pick).
   */
  public async spendSabotage(
    leagueId: string,
    victimUserId: string,
    targetPredictionId: string,
    newPayload: string,
  ): Promise<PowerUpResult> {
    const id = uuid();
    this.store.setSpending(true);
    try {
      const res = await this.api.post<PowerUpResult>('/user/powerups/sabotage', {
        id,
        leagueId,
        victimUserId,
        targetPredictionId,
        newPayloadJson: newPayload,
      });
      this.store.record({ id, type: 'sabotage', leagueId, targetPredictionId });
      await this.refresh(leagueId);
      return res;
    } finally {
      this.store.setSpending(false);
    }
  }

  /** Protect the caller's own match prediction from sabotage. */
  public async activateShield(
    leagueId: string,
    targetPredictionId: string,
  ): Promise<PowerUpResult> {
    const id = uuid();
    this.store.setSpending(true);
    try {
      const res = await this.api.post<PowerUpResult>('/user/powerups/shield', {
        id,
        leagueId,
        targetPredictionId,
      });
      this.store.record({ id, type: 'shield', leagueId, targetPredictionId });
      await this.refresh(leagueId);
      return res;
    } finally {
      this.store.setSpending(false);
    }
  }

  /** Change the caller's own MVP/scorer pick after the jornada started. */
  public async repick(
    leagueId: string,
    targetPredictionId: string,
    newPayload: string,
  ): Promise<PowerUpResult> {
    const id = uuid();
    this.store.setSpending(true);
    try {
      const res = await this.api.post<PowerUpResult>('/user/powerups/repick', {
        id,
        leagueId,
        targetPredictionId,
        newPayloadJson: newPayload,
      });
      this.store.record({ id, type: 'repick', leagueId, targetPredictionId });
      await this.refresh(leagueId);
      return res;
    } finally {
      this.store.setSpending(false);
    }
  }

  /**
   * Repesca: PLACE a forgotten match pick into a LOCKED jornada, paying coins, as
   * long as that specific match hasn't kicked off yet. `type` is one of the four
   * match-level types; `payload` is the already-serialized pick payload JSON. On
   * success the backend creates the (locked) prediction AFTER_COMMIT, so the
   * refetch carries it back as a normal placed pick.
   */
  public async paidPlace(
    leagueId: string,
    matchId: string,
    type: string,
    payload: string,
  ): Promise<PowerUpResult> {
    const id = uuid();
    this.store.setSpending(true);
    try {
      const res = await this.api.post<PowerUpResult>('/user/powerups/paid-place', {
        id,
        leagueId,
        matchId,
        type,
        payloadJson: payload,
      });
      this.store.record({
        id,
        type: 'paid_place',
        leagueId,
        targetPredictionId: res.predictionId ?? id,
      });
      await this.refresh(leagueId);
      return res;
    } finally {
      this.store.setSpending(false);
    }
  }

  /**
   * Stake coins on one of the caller's OWN match props (match_mvp / match_cards
   * / match_scorer): hit → x2 points, miss → the staked coins are lost. The
   * backend debits the stake immediately and applies the multiplier at scoring.
   */
  public async doubleOrNothing(
    leagueId: string,
    targetPredictionId: string,
  ): Promise<PowerUpResult> {
    const id = uuid();
    this.store.setSpending(true);
    try {
      const res = await this.api.post<PowerUpResult>('/user/powerups/double-or-nothing', {
        id,
        leagueId,
        targetPredictionId,
      });
      this.store.record({ id, type: 'double_or_nothing', leagueId, targetPredictionId });
      await this.refresh(leagueId);
      return res;
    } finally {
      this.store.setSpending(false);
    }
  }

  /**
   * Reveal a single rival's pick before the kickoff reveal. The backend marks
   * the spy applied for this actor only; the next league-predictions refetch
   * carries `spiedByMe = true` on that rival row so the UI can show their pick.
   */
  public async spy(
    leagueId: string,
    victimUserId: string,
    targetPredictionId: string,
  ): Promise<PowerUpResult> {
    const id = uuid();
    this.store.setSpending(true);
    try {
      const res = await this.api.post<PowerUpResult>('/user/powerups/spy', {
        id,
        leagueId,
        victimUserId,
        targetPredictionId,
      });
      this.store.record({ id, type: 'spy', leagueId, targetPredictionId });
      await this.refresh(leagueId);
      return res;
    } finally {
      this.store.setSpending(false);
    }
  }

  /** Wallet balance + league predictions both change after a spend. */
  private async refresh(leagueId: string): Promise<void> {
    await Promise.allSettled([
      this.coinApi.fetchWallet(),
      this.predictionApi.fetchForLeague(leagueId),
    ]);
  }
}
