import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { AchievementStore } from '@domain/store/achievement.store';
import { Achievement } from '@domain/model/achievement.model';
import { UserStats, UserLeagueStats } from '@domain/model/stats.model';

/**
 * `/user/me/achievements` and `/user/me/stats` API service.
 */
@Injectable({ providedIn: 'root' })
export class AchievementApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(AchievementStore);

  public achievements$(): Observable<Achievement[]> {
    return this.store.achievements$;
  }

  public globalStats$(): Observable<UserStats | null> {
    return this.store.globalStats$;
  }

  public leagueStats$(): Observable<UserLeagueStats[]> {
    return this.store.leagueStats$;
  }

  public loading$(): Observable<boolean> {
    return this.store.loading$;
  }

  public async fetchAchievements(): Promise<void> {
    this.store.setLoading(true);
    try {
      const achievements = await this.api.get<Achievement[]>('/me/achievements');
      this.store.setAchievements(achievements);
    } finally {
      this.store.setLoading(false);
    }
  }

  public async fetchStats(): Promise<void> {
    const response = await this.api.get<{ global: UserStats; leagues: UserLeagueStats[] }>(
      '/me/stats',
    );
    this.store.setStats(response);
  }
}
