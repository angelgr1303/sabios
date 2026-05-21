package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin operation: mark a Stripe checkout session as completed without going
 * through the webhook. Triggers the same domain event as a real completion
 * ({@code EntitlementUpgradedToPro}) so the league tier gets upgraded by the
 * existing listener.
 */
public record ForceCompleteCheckout(String checkoutSessionId) implements Command {}
