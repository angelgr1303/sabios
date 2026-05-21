package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Insert or update a single scoring rule (e.g. {@code match_exact_score = 5}).
 */
public record UpsertScoringRule(String id, String ruleKey, int points) implements Command {
}
