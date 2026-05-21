package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Upsert a prediction.
 *
 * <p>The handler resolves the unique slot {@code (userId, leagueId, type, targetId)}.
 * If no aggregate exists in that slot, a new one is created with this {@code id};
 * otherwise the existing aggregate's payload is updated (lock-aware).
 *
 * <ul>
 *   <li>{@code id} — aggregate id (used only when creating).</li>
 *   <li>{@code targetId} — nullable. For {@code match_exact} it is the matchId,
 *       for {@code group_winner} the groupKey, for tournament-wide predictions {@code null}.</li>
 *   <li>{@code payloadJson} — serialized {@link app.sabios.core.prediction.domain.payload.PredictionPayload}.</li>
 *   <li>{@code isJoker} — only meaningful in PRO leagues; ignored by free leagues.</li>
 * </ul>
 */
public record PlacePrediction(
    String id,
    String userId,
    String leagueId,
    String type,
    String targetId,
    String payloadJson,
    boolean isJoker
) implements Command {
}
