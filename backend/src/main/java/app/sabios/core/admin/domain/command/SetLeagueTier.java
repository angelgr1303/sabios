package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin operation: manually set a league's tier ({@code free}, {@code pro},
 * {@code platinum}) bypassing the payment flow. Used by the support team to
 * compensate a botched Stripe webhook or to gift a league.
 */
public record SetLeagueTier(String leagueId, String tier) implements Command {}
