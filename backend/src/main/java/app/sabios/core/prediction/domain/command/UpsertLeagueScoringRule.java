package app.sabios.core.prediction.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Set or update the per-league override for a single scoring rule.
 *
 * <p>Only Platinum leagues may write — the handler is the one enforcing the
 * tier check. {@code requesterUserId} must be the league owner.</p>
 */
public record UpsertLeagueScoringRule(
    String id,
    String leagueId,
    String requesterUserId,
    String ruleKey,
    int points
) implements Command {}
