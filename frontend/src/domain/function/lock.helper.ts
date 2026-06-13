import { League, isWorldCup } from '@domain/model/league.model';
import { Match, isLocked as matchKickedOff } from '@domain/model/match.model';

/**
 * Shared, pure lock decision for club competitions (PD/CL) — fantasy-style:
 * every prediction in a jornada locks once the FIRST match of that jornada
 * kicks off. Reused by the predictions UI and the power-up UI so they can't
 * drift (the reopen-feature bug class: frontend re-implementing the lock rule
 * and diverging from the backend — see [[feedback-frontend-mirror-backend-locks]]).
 *
 * MUST mirror the backend `PredictionStartGate.matchdayStarted(...)` + the
 * `PlacePredictionHandler` per-matchday branch. Where the read model exposes a
 * `locked` flag, prefer that source of truth; this is the client-side mirror.
 *
 * World Cup leagues NEVER use this (they lock per match) — the helper returns
 * `false` for WC so it can't accidentally change WC behaviour.
 *
 * @param matchday  the jornada key (e.g. "MD5")
 * @param matches   the candidate matches (the league's competition fixtures)
 * @param league    the league (for competition + reopen flags)
 */
export function matchdayLocked(
  matchday: string,
  matches: Match[],
  league: League | null | undefined,
  now: Date | string | number = new Date(),
): boolean {
  if (isWorldCup(league)) return false;
  const inJornada = matches.filter((m) => m.matchday === matchday);
  if (inJornada.length === 0) return false;
  const started = inJornada.some((m) => matchKickedOff(m, now));
  // The host can reopen the (global-scope) predictions; while reopened the
  // jornada is editable again. Mirrors the WC globals reopen behaviour.
  const reopened = !!league?.globalsReopened;
  return started && !reopened;
}
