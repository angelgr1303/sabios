package app.sabios.payment.domain.command;

import app.sabios.shared.ddd.Command;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Admin command: put a SabiCoins pack on sale (or update its existing sale).
 *
 * <p>Upserts the {@code CoinPackPromo} keyed by {@code packId}
 * ({@code small|medium|large}) and sets it {@code active}. The granted coin
 * amount is untouched — only the displayed price and (optionally) the Stripe
 * price id that charges the discount.</p>
 *
 * @param packId            {@code small} | {@code medium} | {@code large}
 * @param salePriceEur      the discounted price in EUR (cents-exact)
 * @param saleStripePriceId optional Stripe price id charging the discount; null = fall back to base price
 * @param activeUntil       optional auto-expiry; null = no expiry
 */
public record SetCoinPackPromo(
    String packId,
    BigDecimal salePriceEur,
    String saleStripePriceId,
    LocalDateTime activeUntil
) implements Command {}
