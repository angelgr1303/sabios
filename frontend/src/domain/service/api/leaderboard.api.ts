import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { LeaderboardStore } from '@domain/store/leaderboard.store';
import { LeaderboardEntry, withLeaderboardId } from '@domain/model/leaderboard.model';
import { LeaderboardHistory } from '@domain/model/leaderboard-history.model';
import { environment } from '@env/environment';

/**
 * `/user/predictions/leaderboard/{leagueId}` API service.
 *
 * The endpoint returns a sorted leaderboard for one league; we replace any
 * previously cached rows for that league wholesale to avoid stale entries.
 */
@Injectable({ providedIn: 'root' })
export class LeaderboardApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(LeaderboardStore);

  public all$(): Observable<LeaderboardEntry[]> {
    return this.store.entries$;
  }

  public byLeague$(leagueId: string): Observable<LeaderboardEntry[]> {
    return this.store.byLeague$(leagueId);
  }

  public syncByLeague(leagueId: string): LeaderboardEntry[] {
    return this.store.syncByLeague(leagueId);
  }

  public async fetchForLeague(leagueId: string): Promise<void> {
    // The backend returns a paginated shape { rows, total, page, size }.
    const response = await this.api.get<{ rows: LeaderboardEntry[] } | LeaderboardEntry[]>(
      `/predictions/leaderboard/${leagueId}`,
    );
    const raw = Array.isArray(response) ? response : (response.rows ?? []);
    const entries = raw.map((r) => {
      const entry = r.id ? r : withLeaderboardId(r);
      if (entry.avatarUrl && !entry.avatarUrl.startsWith('http')) {
        entry.avatarUrl = `${environment.apiBase}${entry.avatarUrl}`;
      }
      return entry;
    });
    this.store.replaceForLeague({ leagueId, entries });
    this.store.snapshot();
  }

  public async fetchHistory(leagueId: string): Promise<LeaderboardHistory> {
    return this.api.get<LeaderboardHistory>(`/predictions/leaderboard/${leagueId}/history`);
  }
}
