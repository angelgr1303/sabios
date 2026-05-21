import { Injectable, inject } from '@angular/core';

import { ApiClient } from '../network/api.client';

/**
 * Aggregate KPI shape from {@code GET /admin/stats}.
 */
export interface AdminStats {
  totalUsers: number;
  verifiedUsers: number;
  paidUsers: number;
  totalLeagues: number;
  freeLeagues: number;
  proLeagues: number;
  platinumLeagues: number;
  totalPredictions: number;
  totalCheckouts: number;
  completedCheckouts: number;
  totalRevenueEur: number;
  last7DaysSignups: number;
  last7DaysPaidConversions: number;
}

export interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  emailVerified: boolean;
  roles: string[];
  createdAt: string;
  leagueCount: number;
  membershipCount: number;
  predictionCount: number;
}

export interface AdminLeagueRow {
  id: string;
  name: string;
  tier: 'free' | 'pro' | 'platinum';
  ownerUserId: string;
  ownerEmail: string | null;
  memberCount: number;
  inviteCode: string;
  createdAt: string;
  maxMembers: number;
  crestEmoji?: string | null;
  bannerColor?: string | null;
  motto?: string | null;
}

export interface AdminCheckoutSessionRow {
  id: string;
  stripeSessionId: string;
  leagueId: string;
  leagueName: string;
  userId: string;
  userEmail: string;
  status: 'pending' | 'completed' | 'expired' | 'failed';
  createdAt: string;
  completedAt?: string | null;
}

export interface AdminPage<T> {
  rows: T[];
  total: number;
  page: number;
  size: number;
}

export interface AdminSyncStatus {
  lastSyncAt: string;
  lastCompetitionCode: string;
}

/**
 * Wrapper for all {@code /api/v1/admin/*} HTTP calls. The {@link ApiClient}
 * already prefixes the role segment based on the caller's JWT roles, so
 * passing {@code '/stats'} resolves to {@code /api/v1/admin/stats} for
 * admins.
 */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly api = inject(ApiClient);

  // --- Dashboard ------------------------------------------------------------

  public stats(): Promise<AdminStats> {
    return this.api.get<AdminStats>('/stats');
  }

  // --- Users ----------------------------------------------------------------

  public users(params: { q?: string; page?: number; size?: number } = {}): Promise<AdminPage<AdminUserRow>> {
    return this.api.get<AdminPage<AdminUserRow>>('/users', this.cleanParams(params));
  }

  public grantAdmin(userId: string): Promise<void> {
    return this.api.post<void>(`/users/${userId}/grant-admin`, {});
  }

  public revokeAdmin(userId: string): Promise<void> {
    return this.api.post<void>(`/users/${userId}/revoke-admin`, {});
  }

  public anonymizeUser(userId: string): Promise<void> {
    return this.api.post<void>(`/users/${userId}/anonymize`, {});
  }

  // --- Leagues --------------------------------------------------------------

  public leagues(
    params: { q?: string; tier?: string; page?: number; size?: number } = {},
  ): Promise<AdminPage<AdminLeagueRow>> {
    return this.api.get<AdminPage<AdminLeagueRow>>('/leagues', this.cleanParams(params));
  }

  public forceDeleteLeague(leagueId: string): Promise<void> {
    return this.api.post<void>(`/leagues/${leagueId}/force-delete`, {});
  }

  public setLeagueTier(leagueId: string, tier: 'free' | 'pro' | 'platinum'): Promise<void> {
    return this.api.post<void>(`/leagues/${leagueId}/set-tier`, { tier });
  }

  // --- Payments -------------------------------------------------------------

  public payments(
    params: { status?: string; page?: number; size?: number } = {},
  ): Promise<AdminPage<AdminCheckoutSessionRow>> {
    return this.api.get<AdminPage<AdminCheckoutSessionRow>>('/checkout-sessions', this.cleanParams(params));
  }

  public forceCompleteCheckout(checkoutSessionId: string): Promise<void> {
    return this.api.post<void>(`/checkout-sessions/${checkoutSessionId}/mark-completed`, {});
  }

  // --- Sync -----------------------------------------------------------------

  public triggerSync(): Promise<{ success: boolean; competitionCode: string; syncedAt: string }> {
    return this.api.post<{ success: boolean; competitionCode: string; syncedAt: string }>(
      '/tournament/sync',
      {},
    );
  }

  public syncStatus(): Promise<AdminSyncStatus> {
    return this.api.get<AdminSyncStatus>('/tournament/sync-status');
  }

  // --- Scoring --------------------------------------------------------------

  public recomputeScoring(leagueId: string): Promise<{ success: boolean; recomputed: number; leagueId: string }> {
    return this.api.post<{ success: boolean; recomputed: number; leagueId: string }>(
      `/scoring/recompute/${leagueId}`,
      {},
    );
  }

  // --- Audit (placeholder until security agent lands the table) ------------

  public auditLog(params: { page?: number; size?: number } = {}): Promise<AdminPage<Record<string, unknown>>> {
    return this.api.get<AdminPage<Record<string, unknown>>>('/audit-log', this.cleanParams(params));
  }

  private cleanParams<T extends Record<string, unknown>>(input: T): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    Object.entries(input).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') out[k] = v;
    });
    return out;
  }
}
