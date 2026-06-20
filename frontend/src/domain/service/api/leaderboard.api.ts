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

  /**
   * Per-tramo (season split) leaderboard for a club league. Returns the rows
   * directly rather than caching them in the store: a tramo is a transient view
   * the user toggles between "Total" and "Tramo N", so it never replaces the
   * canonical season leaderboard. Empty for World Cup leagues or out-of-range
   * tramos (the backend reports `splits=1` there).
   */
  public async fetchTramo(leagueId: string, tramo: number): Promise<LeaderboardEntry[]> {
    const response = await this.api.get<{
      rows: Array<Omit<LeaderboardEntry, 'id' | 'leagueId'>>;
      tramo: number;
      splits: number;
    }>(`/predictions/leaderboard/${leagueId}/tramo/${tramo}`);
    const raw = response?.rows ?? [];
    return raw.map((r) => {
      const entry = withLeaderboardId({ ...r, leagueId });
      if (entry.avatarUrl && !entry.avatarUrl.startsWith('http')) {
        entry.avatarUrl = `${environment.apiBase}${entry.avatarUrl}`;
      }
      return entry;
    });
  }

  /**
   * The jornadas (matchdays) that exist for the league's competition, in season
   * order. Drives the "General / Jornada N" selector — empty for a competition
   * with no fixtures, so the selector silently collapses to just "General".
   */
  public async fetchMatchdays(leagueId: string): Promise<string[]> {
    const response = await this.api.get<{ competitionCode: string; matchdays: string[] }>(
      `/predictions/leaderboard/${leagueId}/matchdays`,
    );
    return response?.matchdays ?? [];
  }

  /**
   * Per-jornada leaderboard for a single matchday. Like {@link fetchTramo} this
   * is a transient view the user toggles into, so the rows are returned directly
   * rather than cached over the canonical season leaderboard.
   */
  public async fetchMatchday(leagueId: string, matchday: string): Promise<LeaderboardEntry[]> {
    const response = await this.api.get<{
      rows: Array<Omit<LeaderboardEntry, 'id' | 'leagueId'>>;
      matchday: string;
    }>(`/predictions/leaderboard/${leagueId}/matchday/${encodeURIComponent(matchday)}`);
    const raw = response?.rows ?? [];
    return raw.map((r) => {
      const entry = withLeaderboardId({ ...r, leagueId });
      if (entry.avatarUrl && !entry.avatarUrl.startsWith('http')) {
        entry.avatarUrl = `${environment.apiBase}${entry.avatarUrl}`;
      }
      return entry;
    });
  }
}
