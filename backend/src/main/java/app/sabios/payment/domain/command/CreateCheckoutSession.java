package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to create a Stripe Checkout session that upgrades a league to Liga PRO.
 *
 * <p>{@code id} is the {@code CheckoutSession} aggregate id (UUID v4). The Stripe
 * {@code sessionId} is obtained as a side-effect of calling Stripe and is stored
 * on the aggregate after creation.
 */
public record CreateCheckoutSession(String id, String leagueId, String userId) implements Command {
}
