import { Injectable } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { Observable } from 'rxjs';

import { Achievement } from '@domain/model/achievement.model';
import { UserStats, UserLeagueStats } from '@domain/model/stats.model';

interface AchievementState {
  achievements: Achievement[];
  globalStats: UserStats | null;
  leagueStats: UserLeagueStats[];
  loading: boolean;
}

function emptyState(): AchievementState {
  return {
    achievements: [],
    globalStats: null,
    leagueStats: [],
    loading: false,
  };
}

@Injectable({ providedIn: 'root' })
export class AchievementStore extends ComponentStore<AchievementState> {
  constructor() {
    super(emptyState());
  }

  public readonly achievements$: Observable<Achievement[]> = this.select(
    (state) => state.achievements,
  );

  public readonly globalStats$: Observable<UserStats | null> = this.select(
    (state) => state.globalStats,
  );

  public readonly leagueStats$: Observable<UserLeagueStats[]> = this.select(
    (state) => state.leagueStats,
  );

  public readonly loading$: Observable<boolean> = this.select(
    (state) => state.loading,
  );

  public readonly setAchievements = this.updater<Achievement[]>((state, achievements) => ({
    ...state,
    achievements,
  }));

  public readonly setStats = this.updater<{ global: UserStats; leagues: UserLeagueStats[] }>(
    (state, payload) => ({
      ...state,
      globalStats: payload.global,
      leagueStats: payload.leagues,
    }),
  );

  public readonly setLoading = this.updater<boolean>((state, loading) => ({
    ...state,
    loading,
  }));

  public readonly reset = this.updater<void>(() => emptyState());
}
