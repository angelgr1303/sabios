import { PredictionType } from '@domain/model/prediction.model';
import { Team } from '@domain/model/team.model';
import { Player } from '@domain/model/player.model';
import {
  GroupWinnerPayload, GroupThirdPayload,
  TournamentWinnerPayload, TopScorerPayload, MvpPayload, GoldenGlovePayload,
  BestYoungPlayerPayload, TopAssisterPayload,
  FinalMatchupPayload, TopScorerTeamPayload, SemifinalistsPayload,
  ThirdPlacePayload, SilverBallPayload, FinalScorePayload,
  LeagueWinnerPayload, LeagueTeamSetPayload, LeagueTablePayload,
  CoachSackedPayload, MonthMvpPayload,
} from '@domain/model/prediction.model';

/** One segment of a pick: an optional flag/crest rendered right before its label. */
export interface PickPart {
  /** Team code rendered as a flag emoji ahead of the label (omitted → no flag). */
  flag?: string;
  /** Club crest image URL, shown instead of the flag when present (LaLiga/Champions). */
  crestUrl?: string;
  /** Text shown after the optional flag (e.g. "1º MEX", "Bellingham — ENG"). */
  label: string;
}

/** A pick rendered as an ordered list of flag+label parts. */
export interface DescribedPick {
  parts: PickPart[];
}

const DASH: DescribedPick = { parts: [{ label: '—' }] };

export interface DescribeContext {
  teamById: Map<string, Team>;
  playerById: Map<string, Player>;
  /** Resolves a localized team label (e.g. via TeamNamePipe). */
  teamName: (team: Team) => string;
}

function playerPick(ctx: DescribeContext, id: string | undefined): DescribedPick {
  const p = id ? ctx.playerById.get(id) : undefined;
  if (!p) return DASH;
  const team = ctx.teamById.get(p.teamId);
  return { parts: [{ flag: team?.code, crestUrl: team?.crestUrl, label: team ? `${p.name} — ${team.code}` : p.name }] };
}

function teamPick(ctx: DescribeContext, id: string | undefined): DescribedPick {
  const t = id ? ctx.teamById.get(id) : undefined;
  if (!t) return DASH;
  return { parts: [{ flag: t.code, crestUrl: t.crestUrl, label: ctx.teamName(t) }] };
}

/**
 * Decodes a raw `payloadJson` into an ordered list of flag+label parts so each
 * flag renders next to its own label (e.g. "🇲🇽 1º · 🇨🇿 2º"), mirroring how the
 * predictions segment shows the owner's own pick. Returns `null` when the
 * payload is missing or malformed so callers can skip the row.
 */
export function describePick(
  type: PredictionType,
  payloadJson: string,
  ctx: DescribeContext,
): DescribedPick | null {
  if (!payloadJson) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(payloadJson);
  } catch {
    return null;
  }

  switch (type) {
    case 'tournament_winner':
      return teamPick(ctx, (payload as TournamentWinnerPayload).teamId);
    case 'top_scorer_team':
      return teamPick(ctx, (payload as TopScorerTeamPayload).teamId);
    case 'third_place':
      return teamPick(ctx, (payload as ThirdPlacePayload).teamId);

    case 'top_scorer':
      return playerPick(ctx, (payload as TopScorerPayload).playerId);
    case 'mvp':
      return playerPick(ctx, (payload as MvpPayload).playerId);
    case 'golden_glove':
      return playerPick(ctx, (payload as GoldenGlovePayload).playerId);
    case 'best_young_player':
      return playerPick(ctx, (payload as BestYoungPlayerPayload).playerId);
    case 'top_assister':
      return playerPick(ctx, (payload as TopAssisterPayload).playerId);
    case 'silver_ball':
      return playerPick(ctx, (payload as SilverBallPayload).playerId);

    case 'final_matchup': {
      const fm = payload as FinalMatchupPayload;
      const a = ctx.teamById.get(fm.teamAId);
      const b = ctx.teamById.get(fm.teamBId);
      const parts: PickPart[] = [];
      if (a) parts.push({ flag: a.code, crestUrl: a.crestUrl, label: a.code });
      if (a && b) parts.push({ label: 'vs' });
      if (b) parts.push({ flag: b.code, crestUrl: b.crestUrl, label: b.code });
      return parts.length ? { parts } : DASH;
    }
    case 'semifinalists': {
      const sf = payload as SemifinalistsPayload;
      const parts: PickPart[] = (sf.teamIds ?? [])
        .map((id) => ctx.teamById.get(id))
        .filter((t): t is Team => !!t)
        .map((t) => ({ flag: t.code, crestUrl: t.crestUrl, label: t.code }));
      return parts.length ? { parts } : DASH;
    }

    case 'group_winner': {
      const gw = payload as GroupWinnerPayload;
      const first = ctx.teamById.get(gw.firstTeamId);
      const second = ctx.teamById.get(gw.secondTeamId);
      const parts: PickPart[] = [];
      if (first) parts.push({ flag: first.code, crestUrl: first.crestUrl, label: `1º ${first.code}` });
      if (second) parts.push({ flag: second.code, crestUrl: second.crestUrl, label: `2º ${second.code}` });
      return parts.length ? { parts } : DASH;
    }
    case 'group_third': {
      const gt = payload as GroupThirdPayload;
      const t = ctx.teamById.get(gt.teamId);
      return t ? { parts: [{ flag: t.code, crestUrl: t.crestUrl, label: `3º ${t.code}` }] } : DASH;
    }

    case 'final_score': {
      const fs = payload as FinalScorePayload;
      return { parts: [{ label: `${fs.homeGoals}–${fs.awayGoals}` }] };
    }

    // --- Club competition (PD/CL) season globals + props ---
    case 'league_winner':
    case 'league_runner_up':
    case 'league_third':
      return teamPick(ctx, (payload as LeagueWinnerPayload).teamId);
    case 'coach_sacked':
      return teamPick(ctx, (payload as CoachSackedPayload).teamId);
    case 'month_mvp':
      return playerPick(ctx, (payload as MonthMvpPayload).playerId);
    case 'league_europa':
    case 'league_conference':
    case 'league_relegation': {
      const set = payload as LeagueTeamSetPayload;
      const parts: PickPart[] = (set.teamIds ?? [])
        .map((id) => ctx.teamById.get(id))
        .filter((t): t is Team => !!t)
        .map((t) => ({ flag: t.code, crestUrl: t.crestUrl, label: t.code }));
      return parts.length ? { parts } : DASH;
    }
    case 'league_table': {
      // Ordered final standings — show the champion (1st) prefixed with its
      // crest plus a count of how many teams were ordered.
      const ids = (payload as LeagueTablePayload).teamIds ?? [];
      if (ids.length === 0) return DASH;
      const champion = ctx.teamById.get(ids[0]);
      const label = champion
        ? `${ctx.teamName(champion)} · ${ids.length} equipos`
        : `${ids.length} equipos ordenados`;
      return { parts: [{ flag: champion?.code, crestUrl: champion?.crestUrl, label }] };
    }

    default:
      return null;
  }
}
