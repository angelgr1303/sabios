/**
 * TEMP — Route → mock response dispatcher for demo mode.
 *
 * Imported only from `ApiClient` and only when `DemoSession.isActive()`.
 * Delete this whole `domain/demo/` folder when the real backend is live.
 *
 * The matching is intentionally explicit (string equality + tiny regex
 * for `/leagues/{id}` style paths) so it's easy to scan and reason about.
 */

import {
  DEMO_USER,
  DEMO_TOURNAMENT,
  DEMO_TEAMS,
  DEMO_PLAYERS,
  DEMO_MATCHES,
  DEMO_LEAGUES,
  DEMO_LEAGUE_DETAILS,
  DEMO_PREDICTIONS_BY_LEAGUE,
  DEMO_ADMIN_STATS,
  DEMO_ADMIN_USERS_PAGE,
  DEMO_ADMIN_LEAGUES_PAGE,
  DEMO_ADMIN_PAYMENTS_PAGE,
  DEMO_ADMIN_SYNC_STATUS,
  DEMO_ADMIN_AUDIT_PAGE,
  demoLeaderboard,
  demoEntitlement,
} from './demo-data';

type Verb = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** Resolves a (verb, route, params) tuple to the canned mock response. */
export function demoRespond<T>(
  verb: Verb,
  route: string,
  params?: Record<string, unknown>,
): T {
  const path = route.startsWith('/') ? route : `/${route}`;

  if (verb === 'GET') return demoGet<T>(path, params);

  // All mutating verbs short-circuit to "success" so the optimistic UI
  // can finish its flow. Demo doesn't persist anything across reloads.
  return null as unknown as T;
}

function demoGet<T>(path: string, params?: Record<string, unknown>): T {
  // ----- Identity / public catalog -----------------------------------------
  if (path === '/me') return DEMO_USER as unknown as T;
  if (path === '/public/tournament' || path === '/tournament') {
    return DEMO_TOURNAMENT as unknown as T;
  }
  if (path === '/public/teams' || path === '/teams') {
    const group = params?.['group'] as string | undefined;
    const teams = group ? DEMO_TEAMS.filter((t) => t.groupKey === group) : DEMO_TEAMS;
    return teams as unknown as T;
  }
  if (path === '/public/players' || path === '/players') {
    const teamId = params?.['teamId'] as string | undefined;
    const players = teamId ? DEMO_PLAYERS.filter((p) => p.teamId === teamId) : DEMO_PLAYERS;
    return players as unknown as T;
  }
  if (path === '/public/matches' || path === '/matches') {
    return DEMO_MATCHES as unknown as T;
  }

  const matchById = path.match(/^\/(public\/)?matches\/([^/]+)$/);
  if (matchById) {
    const id = matchById[2];
    const m = DEMO_MATCHES.find((m) => m.id === id);
    return (m ?? null) as unknown as T;
  }

  // ----- Leagues -----------------------------------------------------------
  if (path === '/leagues') return DEMO_LEAGUES as unknown as T;

  const leagueById = path.match(/^\/leagues\/([^/]+)$/);
  if (leagueById) {
    const id = leagueById[1];
    return (DEMO_LEAGUE_DETAILS[id] ?? null) as unknown as T;
  }

  // ----- Predictions -------------------------------------------------------
  const predsByLeague = path.match(/^\/predictions\/([^/]+)$/);
  if (predsByLeague) {
    const leagueId = predsByLeague[1];
    return (DEMO_PREDICTIONS_BY_LEAGUE[leagueId] ?? []) as unknown as T;
  }

  const matchPredsInLeague = path.match(/^\/predictions\/([^/]+)\/match\/([^/]+)$/);
  if (matchPredsInLeague) {
    // Return empty bucket — pages handle this as "no one predicted yet".
    return { matchId: matchPredsInLeague[2], predictions: [] } as unknown as T;
  }

  // ----- Leaderboard -------------------------------------------------------
  const leaderboard = path.match(/^\/leaderboard\/([^/]+)$/);
  if (leaderboard) {
    return demoLeaderboard(leaderboard[1]) as unknown as T;
  }

  // ----- Premium / entitlement --------------------------------------------
  const entitlement = path.match(/^\/premium\/entitlement\/([^/]+)$/);
  if (entitlement) {
    return demoEntitlement(entitlement[1]) as unknown as T;
  }

  // ----- Admin -------------------------------------------------------------
  if (path === '/stats') return DEMO_ADMIN_STATS as unknown as T;
  if (path === '/users') return DEMO_ADMIN_USERS_PAGE as unknown as T;
  if (path === '/checkout-sessions') return DEMO_ADMIN_PAYMENTS_PAGE as unknown as T;
  if (path === '/tournament/sync-status') return DEMO_ADMIN_SYNC_STATUS as unknown as T;
  if (path === '/audit-log') return DEMO_ADMIN_AUDIT_PAGE as unknown as T;
  // The admin leagues endpoint reuses '/leagues' under the ROLE_ADMIN prefix.
  // Since route names lose the prefix, we distinguish by params shape: admin
  // sends pagination params; user listing doesn't.
  if (path === '/leagues' && params && ('page' in params || 'pageSize' in params)) {
    return DEMO_ADMIN_LEAGUES_PAGE as unknown as T;
  }

  // ----- Default: empty so loading spinners settle and empty states render.
  // Returning `null` is safer than throwing — most pages tolerate it.
  return null as unknown as T;
}
