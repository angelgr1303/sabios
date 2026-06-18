package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin-driven resolution of a season-long global prediction across every league
 * bound to a competition. Used for the club-competition props whose outcome no
 * upstream feed supplies (champion / runner-up / 3rd / Europa / Conference /
 * relegation / full table / Pichichi / Zamora / top assister / first coach sacked
 * / player of the month).
 *
 * <p>Scores all predictions matching {@code (type, targetId)} in those leagues.
 * Idempotent — {@code Prediction#markScored} rejects an unchanged re-score.
 *
 * @param competitionCode   the competition whose leagues are resolved (e.g. "PD", "CL")
 * @param type              the {@code PredictionType} value being resolved
 * @param targetId          slot discriminator: {@code null} for season-wide props,
 *                          the month key {@code "YYYY-MM"} for {@code month_mvp}
 * @param correctPayloadJson JSON describing the correct answer; shape mirrors the
 *                          prediction payload for the type
 *                          ({@code {teamId}} / {@code {playerId}} / {@code {teamIds:[...]}})
 */
public record ResolveSeasonPrediction(
    String competitionCode,
    String type,
    String targetId,
    String correctPayloadJson
) implements Command {
}
