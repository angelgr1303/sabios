/**
 * TEMP — Mock data for demo mode.
 *
 * Everything in `domain/demo/` is temporary. Delete this entire folder
 * + the DemoSession service + the ApiClient branch when the real
 * backend (Hetzner / api.sabiosporra.com) is live.
 *
 * The shape of each export mirrors the real backend response so the
 * pages don't need any conditional rendering for demo vs real.
 */

import { League } from '@domain/model/league.model';
import { Match } from '@domain/model/match.model';
import { Player } from '@domain/model/player.model';
import { Team } from '@domain/model/team.model';
import { Tournament } from '@domain/model/tournament.model';
import { Prediction } from '@domain/model/prediction.model';
import { User } from '@domain/model/user.model';
import {
  LeagueDetailResponse,
  LeagueMember,
} from '@domain/service/api/league.api';

// =============================================================================
// User
// =============================================================================

export const DEMO_USER: User = {
  id: 'demo-user-0001',
  email: 'demo@sabios.local',
  displayName: 'Sabio Demo',
  roles: ['ROLE_USER', 'ROLE_ADMIN'],
  emailVerified: true,
  emailNotificationsEnabled: true,
  pushNotificationsEnabled: true,
};

// =============================================================================
// Tournament
// =============================================================================

export const DEMO_TOURNAMENT: Tournament = {
  id: 'tourn-wc-2026',
  externalId: 'WC',
  name: 'FIFA World Cup 2026',
  startDate: '2026-06-11',
  endDate: '2026-07-19',
  currentStage: 'group',
};

// =============================================================================
// Teams — 16 teams in groups A–D so every group screen has content.
// =============================================================================

function team(
  id: string,
  code: string,
  name: string,
  group: string,
): Team {
  return {
    id,
    externalId: `ext-${id}`,
    code,
    name,
    crestUrl: `https://crests.football-data.org/${code}.svg`,
    groupKey: group,
    tournamentId: DEMO_TOURNAMENT.id,
  };
}

export const DEMO_TEAMS: Team[] = [
  // Group A
  team('t-esp', 'ESP', 'España',     'A'),
  team('t-uru', 'URU', 'Uruguay',    'A'),
  team('t-kor', 'KOR', 'Corea',      'A'),
  team('t-mar', 'MAR', 'Marruecos',  'A'),
  // Group B
  team('t-fra', 'FRA', 'Francia',    'B'),
  team('t-arg', 'ARG', 'Argentina',  'B'),
  team('t-jpn', 'JPN', 'Japón',      'B'),
  team('t-mex', 'MEX', 'México',     'B'),
  // Group C
  team('t-bra', 'BRA', 'Brasil',     'C'),
  team('t-por', 'POR', 'Portugal',   'C'),
  team('t-usa', 'USA', 'EE. UU.',    'C'),
  team('t-nor', 'NOR', 'Noruega',    'C'),
  // Group D
  team('t-eng', 'ENG', 'Inglaterra', 'D'),
  team('t-ger', 'GER', 'Alemania',   'D'),
  team('t-ned', 'NED', 'Países Bajos','D'),
  team('t-can', 'CAN', 'Canadá',     'D'),
];

// =============================================================================
// Players — top scorers / star talent across our 16 teams.
// =============================================================================

function player(
  id: string,
  name: string,
  position: string,
  teamId: string,
  goals: number,
  assists: number,
): Player {
  return {
    id,
    externalId: `ext-${id}`,
    name,
    position,
    teamId,
    tournamentGoals: goals,
    tournamentAssists: assists,
  } as Player;
}

export const DEMO_PLAYERS: Player[] = [
  player('p-yamal',     'Lamine Yamal',     'Forward',    't-esp', 3, 4),
  player('p-pedri',     'Pedri',            'Midfielder', 't-esp', 2, 2),
  player('p-mbappe',    'Kylian Mbappé',    'Forward',    't-fra', 5, 1),
  player('p-griezmann', 'Antoine Griezmann','Forward',    't-fra', 2, 3),
  player('p-messi',     'Lionel Messi',     'Forward',    't-arg', 4, 3),
  player('p-vinicius',  'Vinícius Júnior',  'Forward',    't-bra', 4, 2),
  player('p-rodrygo',   'Rodrygo',          'Forward',    't-bra', 1, 2),
  player('p-cr7',       'Cristiano Ronaldo','Forward',    't-por', 3, 0),
  player('p-bellingham','Jude Bellingham',  'Midfielder', 't-eng', 2, 3),
  player('p-foden',     'Phil Foden',       'Midfielder', 't-eng', 1, 4),
  player('p-musiala',   'Jamal Musiala',    'Midfielder', 't-ger', 2, 1),
  player('p-gakpo',     'Cody Gakpo',       'Forward',    't-ned', 1, 1),
];

// =============================================================================
// Matches — 12 fixtures across statuses (finished, live, scheduled).
// =============================================================================

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = new Date('2026-06-20T18:00:00Z').getTime();
// We anchor "now" inside the tournament so the demo always shows a
// realistic mix regardless of when the user opens the app.

function match(
  id: string,
  matchday: string,
  homeTeamId: string,
  awayTeamId: string,
  kickoffOffsetMs: number,
  status: Match['status'],
  homeGoals?: number,
  awayGoals?: number,
): Match {
  return {
    id,
    externalId: `ext-${id}`,
    matchday,
    stage: 'group',
    homeTeamId,
    awayTeamId,
    homeGoals,
    awayGoals,
    kickoffAt: new Date(NOW + kickoffOffsetMs).toISOString(),
    status,
    winnerTeamId:
      status === 'finished' && homeGoals !== undefined && awayGoals !== undefined
        ? homeGoals > awayGoals
          ? homeTeamId
          : awayGoals > homeGoals
            ? awayTeamId
            : undefined
        : undefined,
  };
}

export const DEMO_MATCHES: Match[] = [
  // Past — finished
  match('m-1', 'J1', 't-esp', 't-kor', -6 * DAY, 'finished', 3, 0),
  match('m-2', 'J1', 't-uru', 't-mar', -6 * DAY, 'finished', 1, 1),
  match('m-3', 'J1', 't-fra', 't-jpn', -5 * DAY, 'finished', 2, 1),
  match('m-4', 'J1', 't-arg', 't-mex', -5 * DAY, 'finished', 2, 0),
  match('m-5', 'J1', 't-bra', 't-usa', -4 * DAY, 'finished', 4, 0),
  match('m-6', 'J1', 't-por', 't-nor', -4 * DAY, 'finished', 2, 2),
  match('m-7', 'J1', 't-eng', 't-can', -3 * DAY, 'finished', 1, 0),
  // Live now
  match('m-8', 'J2', 't-ger', 't-ned', -45 * 60 * 1000, 'live', 1, 1),
  // Upcoming
  match('m-9',  'J2', 't-esp', 't-uru', +1 * DAY,  'scheduled'),
  match('m-10', 'J2', 't-fra', 't-arg', +2 * DAY,  'scheduled'),
  match('m-11', 'J2', 't-bra', 't-por', +3 * DAY,  'scheduled'),
  match('m-12', 'J2', 't-eng', 't-ger', +4 * DAY,  'scheduled'),
];

// =============================================================================
// Leagues — three leagues so the user sees FREE / PRO / PLATINUM cards.
// =============================================================================

export const DEMO_LEAGUES: League[] = [
  {
    id: 'l-pena',
    name: 'La Peña del Barrio',
    ownerUserId: DEMO_USER.id,
    inviteCode: 'PENA-2026',
    tier: 'free',
    maxMembers: 5,
    crestEmoji: '🏆',
    bannerColor: '#0b1d3a',
    motto: 'Quien acierta paga la cena',
  },
  {
    id: 'l-oficina',
    name: 'Oficina FC',
    ownerUserId: 'demo-user-other',
    inviteCode: 'OFI-2026',
    tier: 'pro',
    maxMembers: 30,
    crestEmoji: '💼',
    bannerColor: '#1a3258',
    motto: 'La porra del café',
  },
  {
    id: 'l-amigos',
    name: 'Amigos Mundialistas',
    ownerUserId: DEMO_USER.id,
    inviteCode: 'AMG-2026',
    tier: 'platinum',
    maxMembers: 99999,
    crestEmoji: '👑',
    bannerColor: '#f4c95d',
    motto: 'Predicción y tertulia',
  },
];

function member(
  userId: string,
  displayName: string,
  role: 'owner' | 'member',
  daysAgo: number,
): LeagueMember {
  return {
    userId,
    displayName,
    role,
    status: 'active',
    joinedAt: new Date(NOW - daysAgo * DAY).toISOString(),
  };
}

const PENA_MEMBERS: LeagueMember[] = [
  member(DEMO_USER.id,        DEMO_USER.displayName, 'owner',  20),
  member('mem-david',         'David',               'member', 18),
  member('mem-javi',          'Javi',                'member', 18),
  member('mem-marta',         'Marta',               'member', 15),
];

const OFICINA_MEMBERS: LeagueMember[] = [
  member('demo-user-other',   'Ana (admin)',         'owner',  25),
  member(DEMO_USER.id,        DEMO_USER.displayName, 'member', 22),
  member('mem-luis',          'Luis',                'member', 22),
  member('mem-elena',         'Elena',               'member', 20),
  member('mem-pablo',         'Pablo',               'member', 18),
  member('mem-andrea',        'Andrea',              'member', 16),
  member('mem-pedro',         'Pedro',               'member', 14),
];

const AMIGOS_MEMBERS: LeagueMember[] = [
  member(DEMO_USER.id,        DEMO_USER.displayName, 'owner',  30),
  member('mem-laura',         'Laura',               'member', 28),
  member('mem-diego',         'Diego',               'member', 27),
  member('mem-clara',         'Clara',               'member', 26),
  member('mem-jose',          'José',                'member', 25),
  member('mem-mar',           'Mar',                 'member', 24),
  member('mem-alvaro',        'Álvaro',              'member', 23),
  member('mem-noa',           'Noa',                 'member', 22),
  member('mem-pol',           'Pol',                 'member', 21),
  member('mem-ines',          'Inés',                'member', 20),
];

export const DEMO_LEAGUE_DETAILS: Record<string, LeagueDetailResponse> = {
  'l-pena': {
    summary: DEMO_LEAGUES[0],
    members: PENA_MEMBERS,
    inviteCode: DEMO_LEAGUES[0].inviteCode,
  },
  'l-oficina': {
    summary: DEMO_LEAGUES[1],
    members: OFICINA_MEMBERS,
    inviteCode: DEMO_LEAGUES[1].inviteCode,
  },
  'l-amigos': {
    summary: DEMO_LEAGUES[2],
    members: AMIGOS_MEMBERS,
    inviteCode: DEMO_LEAGUES[2].inviteCode,
  },
};

// =============================================================================
// Predictions — demo user has placed a handful per league.
// =============================================================================

function prediction(
  id: string,
  leagueId: string,
  type: Prediction['type'],
  payload: Record<string, unknown>,
  pointsAwarded: number,
  locked: boolean,
): Prediction {
  return {
    id,
    leagueId,
    userId: DEMO_USER.id,
    type,
    targetId: (payload['matchId'] as string) ?? (payload['teamId'] as string) ?? (payload['playerId'] as string) ?? undefined,
    payloadJson: JSON.stringify(payload),
    pointsAwarded,
    isJoker: false,
    placedAt: new Date(NOW - 7 * DAY).toISOString(),
    updatedAt: new Date(NOW - 7 * DAY).toISOString(),
    lockedAt: locked ? new Date(NOW - 6 * DAY).toISOString() : undefined,
  };
}

export const DEMO_PREDICTIONS_BY_LEAGUE: Record<string, Prediction[]> = {
  'l-pena': [
    prediction('pr-1', 'l-pena', 'match_exact', { matchId: 'm-1', homeGoals: 2, awayGoals: 0 }, 5, true),
    prediction('pr-2', 'l-pena', 'match_exact', { matchId: 'm-9', homeGoals: 1, awayGoals: 0 }, 0, false),
    prediction('pr-3', 'l-pena', 'tournament_winner', { teamId: 't-esp' }, 0, false),
    prediction('pr-4', 'l-pena', 'top_scorer', { playerId: 'p-mbappe' }, 0, false),
  ],
  'l-oficina': [
    prediction('pr-5', 'l-oficina', 'match_exact', { matchId: 'm-3', homeGoals: 2, awayGoals: 1 }, 7, true),
    prediction('pr-6', 'l-oficina', 'tournament_winner', { teamId: 't-fra' }, 0, false),
  ],
  'l-amigos': [
    prediction('pr-7', 'l-amigos', 'tournament_winner', { teamId: 't-bra' }, 0, false),
    prediction('pr-8', 'l-amigos', 'top_scorer', { playerId: 'p-vinicius' }, 0, false),
    prediction('pr-9', 'l-amigos', 'mvp', { playerId: 'p-bellingham' }, 0, false),
  ],
};

// =============================================================================
// Admin
// =============================================================================

export const DEMO_ADMIN_STATS = {
  totalUsers: 142,
  activeUsers: 87,
  totalLeagues: 24,
  paidLeagues: 9,
  paidLeaguesPro: 6,
  paidLeaguesPlatinum: 3,
  totalRevenue: 165,
  matchesFinished: 7,
  matchesLive: 1,
  matchesScheduled: 4,
  predictionsCount: 538,
  lastSyncAt: new Date(NOW - 4 * 60 * 1000).toISOString(),
};

export const DEMO_ADMIN_USERS_PAGE = {
  items: [
    { id: DEMO_USER.id, email: DEMO_USER.email, displayName: DEMO_USER.displayName, roles: DEMO_USER.roles, createdAt: new Date(NOW - 60 * DAY).toISOString(), leaguesCount: 3 },
    { id: 'demo-user-other', email: 'ana@sabios.local',  displayName: 'Ana',  roles: ['ROLE_USER'], createdAt: new Date(NOW - 30 * DAY).toISOString(), leaguesCount: 1 },
    { id: 'mem-luis',        email: 'luis@sabios.local', displayName: 'Luis', roles: ['ROLE_USER'], createdAt: new Date(NOW - 22 * DAY).toISOString(), leaguesCount: 2 },
    { id: 'mem-marta',       email: 'marta@sabios.local',displayName: 'Marta',roles: ['ROLE_USER'], createdAt: new Date(NOW - 18 * DAY).toISOString(), leaguesCount: 1 },
    { id: 'mem-david',       email: 'david@sabios.local',displayName: 'David',roles: ['ROLE_USER'], createdAt: new Date(NOW - 18 * DAY).toISOString(), leaguesCount: 1 },
  ],
  total: 142,
  page: 0,
  pageSize: 20,
};

export const DEMO_ADMIN_LEAGUES_PAGE = {
  items: DEMO_LEAGUES.map((l, i) => ({
    id: l.id,
    name: l.name,
    tier: l.tier,
    memberCount: [4, 7, 10][i],
    ownerEmail: i === 1 ? 'ana@sabios.local' : DEMO_USER.email,
    createdAt: new Date(NOW - 25 * DAY).toISOString(),
    revenueCents: l.tier === 'free' ? 0 : l.tier === 'pro' ? 1000 : 1500,
  })),
  total: DEMO_LEAGUES.length,
  page: 0,
  pageSize: 20,
};

export const DEMO_ADMIN_PAYMENTS_PAGE = {
  items: [
    { id: 'cs-1', leagueId: 'l-oficina', leagueName: 'Oficina FC',          tier: 'pro',      amountCents: 1000, status: 'completed', createdAt: new Date(NOW - 25 * DAY).toISOString(), userEmail: 'ana@sabios.local' },
    { id: 'cs-2', leagueId: 'l-amigos',  leagueName: 'Amigos Mundialistas', tier: 'platinum', amountCents: 1500, status: 'completed', createdAt: new Date(NOW - 30 * DAY).toISOString(), userEmail: DEMO_USER.email },
  ],
  total: 9,
  page: 0,
  pageSize: 20,
};

export const DEMO_ADMIN_SYNC_STATUS = {
  lastSyncAt: new Date(NOW - 4 * 60 * 1000).toISOString(),
  nextSyncAt: new Date(NOW + 1 * 60 * 1000).toISOString(),
  competitionCodes: ['WC', 'PD'],
  matchesIngested: 7,
  errors: [],
  rateLimitRemaining: 9,
};

export const DEMO_ADMIN_AUDIT_PAGE = {
  items: [
    { id: 'a-1', actorEmail: DEMO_USER.email,   action: 'LOGIN_SUCCESS',    target: '-',                 ip: '192.0.2.10', at: new Date(NOW - 1 * HOUR).toISOString() },
    { id: 'a-2', actorEmail: 'ana@sabios.local',action: 'LEAGUE_CREATED',   target: 'Oficina FC',        ip: '192.0.2.18', at: new Date(NOW - 3 * HOUR).toISOString() },
    { id: 'a-3', actorEmail: 'attacker@x.com',  action: 'LOGIN_LOCKED_OUT', target: 'angel13almansa',    ip: '203.0.113.5',at: new Date(NOW - 6 * HOUR).toISOString() },
    { id: 'a-4', actorEmail: DEMO_USER.email,   action: 'PREDICTION_PLACE', target: 'l-pena / m-1',      ip: '192.0.2.10', at: new Date(NOW - 1 * DAY).toISOString() },
  ],
  total: 4,
  page: 0,
  pageSize: 20,
};

// =============================================================================
// Leaderboard — per-league + global.
// =============================================================================

export function demoLeaderboard(leagueId: string) {
  const entries =
    leagueId === 'l-pena' ? PENA_MEMBERS :
    leagueId === 'l-oficina' ? OFICINA_MEMBERS :
    AMIGOS_MEMBERS;
  return entries.map((m, i) => ({
    userId: m.userId,
    displayName: m.displayName,
    avatarUrl: m.avatarUrl,
    points: Math.max(0, 38 - i * 4 - (m.userId === DEMO_USER.id ? 0 : 1)),
    rank: i + 1,
    isMe: m.userId === DEMO_USER.id,
  }));
}

// =============================================================================
// Entitlement
// =============================================================================

export function demoEntitlement(leagueId: string) {
  const league = DEMO_LEAGUES.find((l) => l.id === leagueId);
  return {
    leagueId,
    tier: league?.tier ?? 'free',
    purchasedAt: league && league.tier !== 'free' ? new Date(NOW - 30 * DAY).toISOString() : null,
    expiresAt: null,
  };
}
