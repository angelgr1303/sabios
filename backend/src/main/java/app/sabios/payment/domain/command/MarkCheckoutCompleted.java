package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command marking a Stripe Checkout session as completed.
 *
 * <p>Carried by {@link app.sabios.payment.domain.event.EntitlementUpgradedToPro} so
 * cross-context listeners (e.g. {@code core/entitlement/}) can react to the upgrade.
 */
public record MarkCheckoutCompleted(String stripeSessionId, String leagueId, String userId) implements Command {
}
