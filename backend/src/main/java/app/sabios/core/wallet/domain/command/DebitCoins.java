package app.sabios.core.wallet.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Debit (spend) coins from a user's wallet.
 *
 * <p>Fails with {@code InsufficientCoinsException} if the balance is below
 * {@code amount}. {@code refType}+{@code refId} make the debit idempotent.</p>
 */
public record DebitCoins(
    String userId,
    int amount,
    String reason,
    String refType,
    String refId
) implements Command {
}
