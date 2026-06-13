package app.sabios.core.wallet.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Credit (add) coins to a user's wallet.
 *
 * <p>{@code reason} is a {@link app.sabios.core.wallet.domain.model.coin.CoinReason}
 * value. {@code refType}+{@code refId} make the credit idempotent: a given
 * (userId, refType, refId) triple is applied at most once.</p>
 */
public record CreditCoins(
    String userId,
    int amount,
    String reason,
    String refType,
    String refId
) implements Command {
}
