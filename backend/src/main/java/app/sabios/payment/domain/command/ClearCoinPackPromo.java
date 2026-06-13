package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin command: clear (deactivate) the sale on a SabiCoins pack, returning it
 * to its base price. No-op when the pack has no promo row.
 *
 * @param packId {@code small} | {@code medium} | {@code large}
 */
public record ClearCoinPackPromo(String packId) implements Command {}
