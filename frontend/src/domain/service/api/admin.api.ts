import { Injectable, inject } from '@angular/core';

import { ApiClient } from '../network/api.client';

/**
 * Aggregate KPI shape from {@code GET /admin/stats}.
 */
export interface AdminStats {
  totalUsers: number;
  deletedUsers: number;
  verifiedUsers: number;
  paidUsers: number;
  totalLeagues: number;
  freeLeagues: number;
  proLeagues: number;
  platinumLeagues: number;
  totalPredictions: number;
  totalCheckouts: number;
  completedCheckouts: number;
  totalRevenueCents: number;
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
  coinBalance: number;
  leagues: string[];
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
  competitionCode: string;
  coinsEnabled: boolean;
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

export interface AdminCoinPackRow {
  id: 'small' | 'medium' | 'large';
  coins: number;
  basePriceEur: number;
  salePriceEur?: number | null;
  saleStripePriceId?: string | null;
  activeUntil?: string | null;
  active: boolean;
  onSale: boolean;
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

export interface PendingResolutionMatch {
  id: string;
  matchday: string;
  stage: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeamName: string;
  awayTeamName: string;
  competitionCode: string;
  homeGoals: number;
  awayGoals: number;
  kickoffAt: string;
  totalCards?: number | null;
  motmPlayerId?: string | null;
  scorerPlayerIds?: string[] | null;
  assisterPlayerIds?: string[] | null;
  /** Who advanced in a knockout (lets the admin form pre-fill the tie-break). */
  winnerTeamId?: string | null;
  /** How a knockout tie was settled: 'extra_time' | 'penalty_shootout'. */
  resultDuration?: string | null;
}

export interface MatchPlayerOption {
  id: string;
  name: string;
  teamName: string;
}

/** One group's actual standings, entered by an admin to score the group bets. */
export interface GroupStandingInput {
  groupKey: string;
  firstTeamId: string;
  secondTeamId: string;
  /** Optional — only PRO/PLATINUM leagues run the 3rd-place bet. */
  thirdTeamId?: string;
}

export interface TournamentAwardRow {
  tournamentId?: string | null;
  mvpPlayerId?: string | null;
  silverBallPlayerId?: string | null;
  bestYoungPlayerId?: string | null;
  goldenGlovePlayerId?: string | null;
  thirdPlaceTeamId?: string | null;
  // Optional manual overrides for the otherwise auto-derived outcomes.
  topScorerPlayerId?: string | null;
  topAssisterPlayerId?: string | null;
  topScorerTeamId?: string | null;
}

/**
 * Wrapper for all {@code /api/v1/admin/*} HTTP calls. Routes carry an
 * explicit {@code /admin/} prefix so the {@link RouteGenerator} bypasses
 * its role-based default (which routes both users and admins to
 * {@code /api/v1/user/...} so admins can use the regular UI as users).
 */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly api = inject(ApiClient);

  // --- Dashboard ------------------------------------------------------------

  public stats(): Promise<AdminStats> {
    return this.api.get<AdminStats>('/admin/stats');
  }

  // --- Users ----------------------------------------------------------------

  public users(
    params: { q?: string; page?: number; size?: number; includeAnonymized?: boolean } = {},
  ): Promise<AdminPage<AdminUserRow>> {
    return this.api.get<AdminPage<AdminUserRow>>('/admin/users', this.cleanParams(params));
  }

  public grantAdmin(userId: string): Promise<void> {
    return this.api.post<void>(`/admin/users/${userId}/grant-admin`, {});
  }

  public revokeAdmin(userId: string): Promise<void> {
    return this.api.post<void>(`/admin/users/${userId}/revoke-admin`, {});
  }

  public anonymizeUser(userId: string): Promise<void> {
    return this.api.post<void>(`/admin/users/${userId}/anonymize`, {});
  }

  /** Current SabiCoins balance for a single user (on-demand refresh). */
  public userCoins(userId: string): Promise<{ balance: number }> {
    return this.api.get<{ balance: number }>(`/admin/users/${userId}/coins`);
  }

  /**
   * Adjust a user's SabiCoins. Positive amount credits, negative debits.
   * Returns the new balance.
   */
  public adjustUserCoins(
    userId: string,
    amount: number,
    reason?: string,
  ): Promise<{ balance: number; reason: string }> {
    return this.api.post<{ balance: number; reason: string }>(
      `/admin/users/${userId}/coins/adjust`,
      { amount, reason },
    );
  }

  // --- Leagues --------------------------------------------------------------

  public leagues(
    params: { q?: string; tier?: string; page?: number; size?: number } = {},
  ): Promise<AdminPage<AdminLeagueRow>> {
    return this.api.get<AdminPage<AdminLeagueRow>>('/admin/leagues', this.cleanParams(params));
  }

  public forceDeleteLeague(leagueId: string): Promise<void> {
    return this.api.post<void>(`/admin/leagues/${leagueId}/force-delete`, {});
  }

  public setLeagueTier(leagueId: string, tier: 'free' | 'pro' | 'platinum'): Promise<void> {
    return this.api.post<void>(`/admin/leagues/${leagueId}/set-tier`, { tier });
  }

  // --- Payments -------------------------------------------------------------

  public payments(
    params: { status?: string; page?: number; size?: number } = {},
  ): Promise<AdminPage<AdminCheckoutSessionRow>> {
    return this.api.get<AdminPage<AdminCheckoutSessionRow>>('/admin/checkout-sessions', this.cleanParams(params));
  }

  public forceCompleteCheckout(checkoutSessionId: string): Promise<void> {
    return this.api.post<void>(`/admin/checkout-sessions/${checkoutSessionId}/mark-completed`, {});
  }

  // --- SabiCoins offers -----------------------------------------------------

  public coinPacks(): Promise<AdminCoinPackRow[]> {
    return this.api.get<AdminCoinPackRow[]>('/admin/coins/packs');
  }

  public setCoinPackPromo(
    pack: string,
    body: { salePriceEur: number; saleStripePriceId?: string; activeUntil?: string },
  ): Promise<{ success: boolean }> {
    return this.api.post<{ success: boolean }>(`/admin/coins/packs/${pack}/promo`, body);
  }

  public clearCoinPackPromo(pack: string): Promise<{ success: boolean }> {
    return this.api.post<{ success: boolean }>(`/admin/coins/packs/${pack}/promo/clear`, {});
  }

  // --- Sync -----------------------------------------------------------------

  public triggerSync(): Promise<{ success: boolean; competitionCode: string; syncedAt: string }> {
    return this.api.post<{ success: boolean; competitionCode: string; syncedAt: string }>(
      '/admin/tournament/sync',
      {},
    );
  }

  /** Triggers a sync for a specific competition code (WC / PD / CL). */
  public triggerSyncFor(
    code: string,
  ): Promise<{ success: boolean; competitionCode: string; syncedAt: string }> {
    return this.api.post<{ success: boolean; competitionCode: string; syncedAt: string }>(
      `/admin/tournament/sync-now/${code}`,
      {},
    );
  }

  public syncStatus(): Promise<AdminSyncStatus> {
    return this.api.get<AdminSyncStatus>('/admin/tournament/sync-status');
  }

  // --- Scoring --------------------------------------------------------------

  public recomputeScoring(leagueId: string): Promise<{ success: boolean; recomputed: number; leagueId: string }> {
    return this.api.post<{ success: boolean; recomputed: number; leagueId: string }>(
      `/admin/scoring/recompute/${leagueId}`,
      {},
    );
  }

  /**
   * Resolves the per-group bets (group_winner 1st/2nd + group_third 3rd) from
   * admin-entered standings. The free football-data feed has no standings
   * endpoint, so these points are only awarded once an admin submits this.
   * Idempotent on the backend.
   */
  public scoreGroupStandings(
    groups: GroupStandingInput[],
  ): Promise<{ success: boolean; scored: number; failed: number; groups: number }> {
    return this.api.post<{ success: boolean; scored: number; failed: number; groups: number }>(
      '/admin/scoring/score-group-standings',
      { groups },
    );
  }

  /**
   * Scores every tournament-wide (global) prediction — winner, finalists,
   * semifinalists, top scorer / assister, final score, MVP, Golden Glove,
   * Silver Ball, best young, third place — from the current tournament's
   * resolved outcomes. Objective outcomes are derived from matches/players;
   * jury awards come from the saved awards. Idempotent on the backend, so it is
   * safe to press again after entering more results.
   */
  public scoreTournamentGlobals(): Promise<{ success: boolean; scored: number }> {
    return this.api.post<{ success: boolean; scored: number }>(
      '/admin/scoring/score-globals',
      {},
    );
  }

  // --- Match Resolution -----------------------------------------------------

  public pendingResolutionMatches(): Promise<PendingResolutionMatch[]> {
    return this.api.get<PendingResolutionMatch[]>('/admin/matches/pending-resolution');
  }

  /** All finished matches (not just those pending cards/MOTM/scorers). */
  public finishedMatches(): Promise<PendingResolutionMatch[]> {
    return this.api.get<PendingResolutionMatch[]>('/admin/matches/finished');
  }

  public resolveMatch(
    matchId: string,
    body: { totalCards?: number | null; motmPlayerId?: string | null; scorerPlayerIds?: string[] | null; assisterPlayerIds?: string[] | null },
  ): Promise<{ success: boolean }> {
    return this.api.post<{ success: boolean }>(`/admin/matches/${matchId}/resolve`, body);
  }

  public matchPlayers(matchId: string): Promise<MatchPlayerOption[]> {
    return this.api.get<MatchPlayerOption[]>(`/admin/matches/${matchId}/players`);
  }

  /**
   * Sets or corrects a finished match's final score. A match can land in
   * {@code finished} with a null/wrong score that ingestion will never fix;
   * this lets an admin override it. The score is the 90-minute result.
   * {@code winnerTeamId} + {@code duration} ('extra_time' | 'penalty_shootout')
   * are only meaningful for a knockout level on the 90-minute score.
   */
  public correctMatchScore(
    matchId: string,
    homeGoals: number,
    awayGoals: number,
    winnerTeamId?: string,
    duration?: string,
  ): Promise<{ success: boolean }> {
    const body: { homeGoals: number; awayGoals: number; winnerTeamId?: string; duration?: string } = {
      homeGoals,
      awayGoals,
    };
    if (winnerTeamId) body.winnerTeamId = winnerTeamId;
    if (duration) body.duration = duration;
    return this.api.post<{ success: boolean }>(`/admin/matches/${matchId}/score`, body);
  }

  // --- Tournament Awards ---------------------------------------------------

  public getTournamentAwards(): Promise<TournamentAwardRow> {
    return this.api.get<TournamentAwardRow>('/admin/tournament/awards');
  }

  public saveTournamentAwards(body: Partial<TournamentAwardRow>): Promise<{ success: boolean }> {
    return this.api.post<{ success: boolean }>('/admin/tournament/awards', body);
  }

  // --- Audit (placeholder until security agent lands the table) ------------

  public auditLog(params: { page?: number; size?: number } = {}): Promise<AdminPage<Record<string, unknown>>> {
    return this.api.get<AdminPage<Record<string, unknown>>>('/admin/audit-log', this.cleanParams(params));
  }

  private cleanParams<T extends Record<string, unknown>>(input: T): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    Object.entries(input).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') out[k] = v;
    });
    return out;
  }

  // --- Push Broadcast --------------------------------------------------------

  public broadcastPush(body: { title: string; body: string; url: string }): Promise<{ success: boolean; sent: number }> {
    return this.api.post<{ success: boolean; sent: number }>('/admin/push/broadcast', body);
  }

  // --- Email Broadcast -------------------------------------------------------

  public broadcastEmail(body: { subject: string; body: string; ctaUrl: string; ctaLabel: string }): Promise<{ success: boolean; sent: number }> {
    return this.api.post<{ success: boolean; sent: number }>('/admin/email/broadcast', body);
  }
}
