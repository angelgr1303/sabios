import { uuid } from '@domain/function/uuid.helper';
import { CompetitionCode, League } from '@domain/model/league.model';

/** `POST /user/leagues/create`. */
export interface CreateLeague {
  id: string;
  name: string;
  crestEmoji?: string;
  bannerColor?: string;
  /** WC (default) | PD (LaLiga) | CL (Champions). Chosen in step 0 of the wizard. */
  competitionCode?: CompetitionCode;
  /** Initial config: enable the coin economy. Defaults to false ("configure later"). */
  coinsEnabled?: boolean;
  /** Season tramos for club leagues: 1 (none) | 3 | 4. Omitted/1 for World Cup. */
  splits?: number;
}

export function emptyCreateLeague(): CreateLeague {
  return { id: uuid(), name: '', coinsEnabled: false, splits: 1 };
}

/** `POST /user/leagues/{id}/settings`. Per-league config changed from the gear menu. */
export interface UpdateLeagueSettings {
  id: string;
  coinsEnabled?: boolean;
  /** Season tramos: 1 (none) | 3 | 4. Pre-start only — backend rejects after kickoff. */
  splits?: number;
  /**
   * CSV of allowed coin-spend power-ups (e.g. `"sabotage,shield"`). Omit to leave
   * unchanged; `""` means none allowed. Editable any time.
   */
  allowedPurchases?: string;
}

export function updateLeagueSettingsFromEntity(league: League): UpdateLeagueSettings {
  return {
    id: league.id,
    coinsEnabled: !!league.coinsEnabled,
    splits: league.splits ?? 1,
    allowedPurchases: league.allowedPurchases,
  };
}

/** `POST /user/leagues/join`. */
export interface JoinLeague {
  inviteCode: string;
}

export function emptyJoinLeague(): JoinLeague {
  return { inviteCode: '' };
}

/** `POST /user/leagues/{id}/rename`. */
export interface RenameLeague {
  id: string;
  name: string;
}

export function emptyRenameLeague(): RenameLeague {
  return { id: '', name: '' };
}

export function renameLeagueFromEntity(league: League): RenameLeague {
  return { id: league.id, name: league.name };
}

/** `POST /user/leagues/{id}/customize` (PRO only). */
export interface CustomizeLeague {
  id: string;
  crestEmoji?: string;
  bannerColor?: string;
  motto?: string;
}

export function emptyCustomizeLeague(): CustomizeLeague {
  return { id: '' };
}

export function customizeLeagueFromEntity(league: League): CustomizeLeague {
  return {
    id: league.id,
    crestEmoji: league.crestEmoji,
    bannerColor: league.bannerColor,
    motto: league.motto,
  };
}

/** `POST /user/leagues/{id}/leave`. */
export interface LeaveLeague {
  id: string;
}

export function emptyLeaveLeague(): LeaveLeague {
  return { id: '' };
}

/** `POST /user/leagues/{id}/kick/{memberId}`. */
export interface KickMember {
  leagueId: string;
  memberId: string;
}

export function emptyKickMember(): KickMember {
  return { leagueId: '', memberId: '' };
}
