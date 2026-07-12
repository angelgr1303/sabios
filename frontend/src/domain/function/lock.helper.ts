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
  targetSeasonId?: number | null,
): boolean {
  if (isWorldCup(league)) return false;
  // Las claves de jornada (MD1..MD38) se repiten cada temporada: sin acotar por
  // temporada, la MD1 terminada del año pasado "bloquearía" la MD1 de este año.
  // Espejo del PredictionStartGate.matchdayStarted(code, matchday, seasonId).
  const inJornada = matches.filter(
    (m) =>
      m.matchday === matchday &&
      (targetSeasonId == null || m.seasonId === targetSeasonId),
  );
  if (inJornada.length === 0) return false;
  // Per-match jornada lock: once the first fixture of the jornada kicks off the
  // WHOLE jornada freezes. Mirrors the backend `PlacePredictionHandler`
  // per-matchday branch EXACTLY — which does NOT honour the host "reopen" flag.
  // Reopen only reopens the season/global + group bets (their own slot-lock
  // logic); per-match predictions never reopen. Factoring `globalsReopened` in
  // here would let the UI offer picks the server then rejects (500).
  return inJornada.some((m) => matchKickedOff(m, now));
}

/**
 * Pure mirror of the backend `MonthStartGate.monthLocked(...)` for the
 * `month_mvp` season prediction: a month is LOCKED (== revealed) once its FIRST
 * (earliest) match has kicked off. The caller is responsible for resolving WHICH
 * match is the month's first one (the earliest kickoff among the competition's
 * fixtures whose kickoff "YYYY-MM" matches the month) and passing its ISO
 * kickoff string here — the backend is the source of truth, this only mirrors
 * the boundary so the UI can dim/lock chips client-side.
 *
 * `firstKickoffIso` is the server timestamp of that first match (UTC-naive);
 * pass it through `parseServerDate` at the call site so wall-clock-now matches
 * the backend. Returns `false` when there is no such match (nothing to lock).
 *
 * @param firstKickoffMs  epoch millis of the month's first-match kickoff, or NaN/null
 * @param now             current epoch millis (defaults to now)
 */
export function monthLockedByKickoff(
  firstKickoffMs: number | null | undefined,
  now: number = Date.now(),
): boolean {
  if (firstKickoffMs == null || isNaN(firstKickoffMs)) return false;
  return now >= firstKickoffMs;
}
