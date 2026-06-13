package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command marking a Stripe Checkout session for a SabiCoins pack as completed.
 *
 * <p>Carried by {@link app.sabios.payment.domain.event.CoinsPurchased} so the
 * AFTER_COMMIT listener can credit the user's wallet. The granted coin amount
 * is intentionally NOT carried here — it is resolved server-side from
 * {@code app.coins.pack.*} by pack id, so the client can never influence it.
 *
 * <p>{@code stripeSessionId} doubles as the wallet credit idempotency key.
 */
public record MarkCoinsPurchased(String stripeSessionId, String userId, String coinPack) implements Command {
}
