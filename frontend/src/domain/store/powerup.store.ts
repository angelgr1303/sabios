import { Injectable } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';

import { PowerUpType } from '@domain/model/powerup.model';

/**
 * One recorded power-up the current user has spent this session. Minimal — the
 * authoritative state lives server-side; this just powers optimistic UI hints
 * (e.g. "ya tienes escudo aquí") and a small loading flag.
 */
export interface PowerUpUsage {
  id: string;
  type: PowerUpType;
  leagueId: string;
  targetPredictionId: string;
}

interface PowerUpState {
  recent: PowerUpUsage[];
  /** True while a spend request is in flight. */
  spending: boolean;
}

function emptyState(): PowerUpState {
  return { recent: [], spending: false };
}

/**
 * Tracks recent power-up usages + a spend-in-flight flag. Per-user store — MUST
 * be reset on logout (registered in `SabiosBootstrap.resetAllStores`).
 */
@Injectable({ providedIn: 'root' })
export class PowerUpStore extends ComponentStore<PowerUpState> {
  constructor() {
    super(emptyState());
  }

  public readonly recent$: Observable<PowerUpUsage[]> = this.select((s) => s.recent);
  public readonly spending$: Observable<boolean> = this.select((s) => s.spending);

  public readonly setSpending = this.updater<boolean>((state, spending) => ({
    ...state,
    spending,
  }));

  public readonly record = this.updater<PowerUpUsage>((state, usage) => ({
    ...state,
    recent: [usage, ...state.recent.filter((u) => u.id !== usage.id)],
  }));

  /** Synchronous check: did the user already shield this prediction this session? */
  public hasShielded(targetPredictionId: string): boolean {
    return this.get().recent.some(
      (u) => u.type === 'shield' && u.targetPredictionId === targetPredictionId,
    );
  }

  /** Synchronous check: did the user already double-or-nothing this pick this session? */
  public hasDoubledOrNothing(targetPredictionId: string): boolean {
    return this.get().recent.some(
      (u) => u.type === 'double_or_nothing' && u.targetPredictionId === targetPredictionId,
    );
  }

  /** Synchronous check: did the user already spy this rival pick this session? */
  public hasSpied(targetPredictionId: string): boolean {
    return this.get().recent.some(
      (u) => u.type === 'spy' && u.targetPredictionId === targetPredictionId,
    );
  }

  public readonly reset = this.updater<void>(() => emptyState());
}
