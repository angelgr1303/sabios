import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { environment } from '@env/environment';
import { LeagueStore } from '@domain/store/league.store';
import { League } from '@domain/model/league.model';
import {
  CreateLeague,
  CustomizeLeague,
  JoinLeague,
  KickMember,
  LeaveLeague,
  RenameLeague,
} from '@domain/command/league.command';
import { HttpErrorResponse } from '@angular/common/http';

/** Shape returned by `GET /user/leagues/{id}`. */
export interface LeagueDetailResponse {
  summary: League;
  members: LeagueMember[];
  inviteCode?: string;
}

export interface LeagueMember {
  userId: string;
  displayName: string;
  role: 'owner' | 'member';
  status: 'active' | 'left' | 'kicked';
  joinedAt: string;
  avatarUrl?: string;
}

/**
 * `/user/leagues/*` API service.
 *
 * Routes:
 *  - `GET    /user/leagues`                          → fetchAll
 *  - `GET    /user/leagues/{id}`                     → fetchById
 *  - `POST   /user/leagues/create`                   → create
 *  - `POST   /user/leagues/join`                     → join
 *  - `POST   /user/leagues/{id}/rename`              → rename
 *  - `POST   /user/leagues/{id}/customize`           → customize (PRO only)
 *  - `POST   /user/leagues/{id}/leave`               → leave
 *  - `POST   /user/leagues/{id}/kick/{memberId}`     → kick (owner only)
 */
@Injectable({ providedIn: 'root' })
export class LeagueApi {
  private readonly api = inject(ApiClient);
  private readonly store = inject(LeagueStore);

  // --- Selectors ------------------------------------------------------------

  public all$(): Observable<League[]> {
    return this.store.leagues$;
  }

  public byId$(id: string): Observable<League | null> {
    return this.store.byId$(id);
  }

  public syncById(id: string): League | null {
    return this.store.syncById(id);
  }

  // --- Queries --------------------------------------------------------------

  public async fetchAll(): Promise<void> {
    const items = await this.api.get<League[]>('/leagues');
    // Authoritative "all my leagues" list — RESET first so leagues from a
    // previously-logged-in user (still in IndexedDB snapshot) get evicted.
    this.store.reset();
    this.store.saveAll(items);
    this.store.snapshot();
  }

  public async fetchById(id: string): Promise<void> {
    const detail = await this.api.get<LeagueDetailResponse>(`/leagues/${id}`);
    const item: League = {
      ...detail.summary,
      inviteCode: detail.inviteCode ?? detail.summary.inviteCode,
    };
    this.store.save(item);
    this.store.snapshot();
  }

  /** Like `fetchById` but returns the raw detail (summary + members + inviteCode). */
  public async fetchDetail(id: string): Promise<LeagueDetailResponse> {
    const detail = await this.api.get<LeagueDetailResponse>(`/leagues/${id}`);
    const item: League = {
      ...detail.summary,
      inviteCode: detail.inviteCode ?? detail.summary.inviteCode,
    };
    this.store.save(item);
    this.store.snapshot();
    // Absolutize member avatar URLs (backend returns relative /uploads/... paths).
    if (detail.members) {
      const base = (environment as Record<string, unknown>)['apiBase'] as string || '';
      for (const m of detail.members) {
        if (m.avatarUrl && !m.avatarUrl.startsWith('http')) {
          m.avatarUrl = `${base}${m.avatarUrl}`;
        }
      }
    }
    return detail;
  }

  // --- Mutations ------------------------------------------------------------

  public async create(command: CreateLeague): Promise<void> {
    await this.api.post('/leagues/create', command);
    await this.fetchAll();
  }

  public async join(command: JoinLeague): Promise<void> {
    await this.api.post('/leagues/join', command);
    await this.fetchAll();
  }

  public async rename(command: RenameLeague): Promise<void> {
    await this.api.post(`/leagues/${command.id}/rename`, { name: command.name });
    await this.fetchById(command.id);
  }

  public async customize(command: CustomizeLeague): Promise<void> {
    await this.api.post(`/leagues/${command.id}/customize`, {
      crestEmoji: command.crestEmoji,
      bannerColor: command.bannerColor,
      motto: command.motto,
    });
    await this.fetchById(command.id);
  }

  public async leave(command: LeaveLeague): Promise<void> {
    await this.api.post(`/leagues/${command.id}/leave`, {});
    this.store.remove(command.id);
    this.store.snapshot();
  }

  public async kick(command: KickMember): Promise<void> {
    await this.api.post(`/leagues/${command.leagueId}/kick/${command.memberId}`, {});
    await this.fetchById(command.leagueId);
  }

  /**
   * Delete a league entirely (owner-only). Calls `DELETE /user/leagues/{id}`;
   * if the backend has only shipped a `POST /user/leagues/{id}/delete`
   * fallback (e.g. parallel backend agent is still in flight), we retry that
   * shape before surfacing the error to the caller.
   */
  public async deleteLeague(id: string): Promise<void> {
    try {
      await this.api.delete(`/leagues/${id}`);
    } catch (err) {
      const status = err instanceof HttpErrorResponse ? err.status : 0;
      // 404 / 405 typically mean the DELETE verb isn't wired yet on the
      // backend — fall back to the POST-style endpoint described in the spec.
      if (status === 404 || status === 405) {
        await this.api.post(`/leagues/${id}/delete`, {});
      } else {
        throw err;
      }
    }
    this.store.remove(id);
    this.store.snapshot();
  }
}
