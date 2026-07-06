package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin-triggered, idempotent pass that scores every tournament-wide (global)
 * prediction from the current tournament's resolved outcomes: tournament
 * winner, finalists, semifinalists, top scorer, top scorer's team, top
 * assister, exact final score, MVP (Balón de Oro), Golden Glove, Silver Ball,
 * best young player and third place.
 *
 * <p>Group bets ({@code group_winner} / {@code group_third}) are scored
 * separately via {@code ScoreGroupStandings}. Match-level bets are scored on
 * match resolution via {@code ScorePredictionsForMatch}.
 *
 * <p>Carries no payload: the truth values are resolved server-side (objective
 * outcomes derived from matches/players, jury awards read from the admin-entered
 * {@code TournamentAward}). Re-running does not move points for outcomes that
 * have not changed.
 */
public record ScoreTournamentGlobals() implements Command {
}
