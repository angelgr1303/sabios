import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../network/api.client';
import { RouteGenerator } from '../network/route-generator.service';
import { environment } from '@env/environment';
import { AuthStore } from '@domain/store/auth/auth.store';
import { LeagueStore } from '@domain/store/league.store';
import { League } from '@domain/model/league.model';
import {
  CreateLeague,
  CustomizeLeague,
  JoinLeague,
  KickMember,
  LeaveLeague,
  RenameLeague,
  UpdateLeagueSettings,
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
  private readonly authStore = inject(AuthStore);

  // --- Selectors ------------------------------------------------------------

  public all$(): Observable<League[]> {
    return this.store.leagues$;
  }

  /** Emits `true` once `fetchAll` has resolved at least once this session. */
  public loaded$(): Observable<boolean> {
    return this.store.loaded$;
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
    // Absolutize crestImageUrl for all leagues.
    for (const l of items) {
      l.crestImageUrl = this.absolutize(l.crestImageUrl);
    }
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
      crestImageUrl: this.absolutize(detail.summary.crestImageUrl),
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
      crestImageUrl: this.absolutize(detail.summary.crestImageUrl),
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

  /**
   * Update per-league configuration from the gear/settings menu (owner-only).
   * Sends only the configurable fields; the competition is immutable and never
   * sent. Patches the locally-cached league for instant UI feedback, then
   * re-fetches the authoritative detail.
   */
  public async updateSettings(command: UpdateLeagueSettings): Promise<void> {
    await this.api.post(`/leagues/${command.id}/settings`, {
      coinsEnabled: command.coinsEnabled,
      splits: command.splits,
      ...(command.allowedPurchases != null ? { allowedPurchases: command.allowedPurchases } : {}),
    });
    const cached = this.store.syncById(command.id);
    if (cached) {
      this.store.save({
        ...cached,
        coinsEnabled: command.coinsEnabled,
        ...(command.splits != null ? { splits: command.splits } : {}),
        ...(command.allowedPurchases != null ? { allowedPurchases: command.allowedPurchases } : {}),
      });
      this.store.snapshot();
    }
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
   * Reopen (or re-close) predictions for a PLATINUM league (owner-only).
   *
   * `scope` selects which set of predictions: `globals` (tournament-wide picks)
   * or `groups` (per-group picks). `reopened` is the explicit new state — the
   * host turns it ON to let members edit again (others' picks stay hidden) and
   * OFF to lock and reveal. Backend enforces owner + PLATINUM; this only calls.
   *
   * On success the locally-cached league flag is patched so the toggle reflects
   * reality immediately, then the detail is re-fetched for authoritative state.
   */
  public async reopenPredictions(
    leagueId: string,
    scope: 'globals' | 'groups',
    reopened: boolean,
  ): Promise<void> {
    await this.api.post(`/leagues/${leagueId}/reopen`, { scope, reopened });
    const cached = this.store.syncById(leagueId);
    if (cached) {
      const patch = scope === 'globals'
        ? { globalsReopened: reopened }
        : { groupsReopened: reopened };
      this.store.save({ ...cached, ...patch });
      this.store.snapshot();
    }
    await this.fetchById(leagueId);
  }

  /**
   * Delete a league entirely (owner-only).
   */
  public async deleteLeague(id: string): Promise<void> {
    await this.api.post(`/leagues/${id}/delete`, {});
    this.store.remove(id);
    this.store.snapshot();
  }

  /**
   * Upload a custom crest image for a PLATINUM league (owner-only). Uses raw
   * `fetch` because `ApiClient.post` serializes JSON; multipart needs the
   * FormData body to pass through untouched.
   *
   * Returns the absolute crest image URL. Throws `Error` with status 402 when
   * the league is not PLATINUM.
   */
  public async uploadCrestImage(leagueId: string, file: File): Promise<string> {
    const token = this.authStore.syncAccessToken();
    if (!token) throw new Error('No autenticado.');

    const url = `${RouteGenerator.host()}/api/v1/user/leagues/${leagueId}/crest-image`;
    const body = new FormData();
    body.append('file', file, file.name);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'ngsw-bypass': 'true',
      },
      body,
    });

    if (response.status === 402) {
      throw Object.assign(
        new Error('La imagen personalizada requiere Liga PLATINUM.'),
        { status: 402 },
      );
    }
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw Object.assign(new Error(text || `Error ${response.status}`), { status: response.status });
    }

    const payload = (await response.json()) as { crestImageUrl: string };
    const relative = payload.crestImageUrl ?? '';
    const absolute = this.absolutize(relative) ?? relative;

    // Patch the locally-cached league so the UI re-renders immediately.
    const cached = this.store.syncById(leagueId);
    if (cached) {
      this.store.save({ ...cached, crestImageUrl: absolute });
      this.store.snapshot();
    }
    return absolute;
  }

  // --- Helpers ---------------------------------------------------------------

  private absolutize(url?: string | null): string | undefined {
    if (!url) return undefined;
    if (url.startsWith('http')) return url;
    return `${environment.apiBase}${url.startsWith('/') ? '' : '/'}${url}`;
  }
}
