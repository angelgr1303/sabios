package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Locks every prediction belonging to a single jornada/matchday of a club
 * competition (PD/CL), fantasy-style: the whole matchday closes together when
 * its FIRST fixture kicks off, regardless of each match's individual kickoff.
 *
 * <p>Covers both the match-tied predictions whose target match is in
 * {@code (competitionCode, matchday)} AND that competition's tournament-wide
 * globals (winner, top scorer, …). Idempotent — already-locked rows are skipped.
 *
 * <p>Never fired for the World Cup ({@code wc_groups_ko}): WC predictions lock
 * per match at their own kickoff via {@link LockPredictionsForMatch} and the
 * global / per-group sweeps. Only competitions whose
 * {@code CompetitionFormat.locksPerMatchday()} is true use this command.
 */
public record LockMatchdayPredictions(String competitionCode, String matchday) implements Command {
}
