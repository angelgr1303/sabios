package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin-triggered, idempotent pass that scores the season-long globals of every
 * league bound to a club competition (PD / CL) from that competition's OWN
 * outcomes — the club counterpart of {@link ScoreTournamentGlobals}.
 *
 * <p>Each league is scored against the truth of its bound
 * {@code (competitionCode, seasonId)}: final-table positions from the computed
 * standings (only once the season is over), Pichichi / top assister from the
 * competition-scoped player stats, and for Champions the cup outcomes (winner,
 * runner-up, semifinalists, exact final score) from the knockout fixtures.
 *
 * <p>The jury/no-feed props (Zamora, UEFA Player of the Season, first coach
 * sacked, player of the month) stay admin-entered via
 * {@link ResolveSeasonPrediction} and are never touched here.
 *
 * @param competitionCode the club competition to score (e.g. "PD", "CL")
 */
public record ScoreClubSeasonGlobals(String competitionCode) implements Command {
}
