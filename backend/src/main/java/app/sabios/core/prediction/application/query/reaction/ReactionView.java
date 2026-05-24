package app.sabios.core.prediction.application.query.reaction;

/**
 * Read-model DTO for a single reaction, enriched with the reactor's profile info.
 */
public record ReactionView(
    String id,
    String predictionId,
    String userId,
    String displayName,
    String avatarUrl,
    String emoji
) {
}
