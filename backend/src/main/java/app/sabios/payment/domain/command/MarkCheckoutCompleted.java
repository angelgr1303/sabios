package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command marking a Stripe Checkout session as completed.
 *
 * <p>Carried by {@link app.sabios.payment.domain.event.EntitlementUpgradedToPro} so
 * cross-context listeners (e.g. {@code core/entitlement/}) can react to the upgrade.
 *
 * <p>{@code tier} is the purchased tier ({@code pro} | {@code platinum}) so the
 * downstream entitlement + league upgrade target the tier that was actually paid.
 */
public record MarkCheckoutCompleted(String stripeSessionId, String leagueId, String userId, String tier) implements Command {
}
