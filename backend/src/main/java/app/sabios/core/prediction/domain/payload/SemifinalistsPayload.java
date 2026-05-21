package app.sabios.core.prediction.domain.payload;

import java.util.List;

/**
 * Predicted four semi-finalist teams.
 *
 * <p>PRO/PLATINUM-only prediction. Order-independent: scoring intersects the
 * predicted set with the actual semi-finalists and awards points per match.
 */
public record SemifinalistsPayload(List<String> teamIds) implements PredictionPayload {
}
