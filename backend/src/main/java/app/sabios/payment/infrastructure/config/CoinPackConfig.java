package app.sabios.payment.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

/**
 * Server-authoritative mapping of coin-pack id → granted SabiCoins amount,
 * bound from {@code app.coins.pack.*} in {@code application.properties}
 * (overridable per environment via env vars).
 *
 * <p><b>NEVER trust the client for the credited amount.</b> The Tienda displays
 * its own pack catalog for marketing, but the actual credit always comes from
 * these constants, keyed by the {@code coinPack} discriminator we persisted on
 * the {@code CheckoutSession} at creation time.</p>
 */
@Component
public class CoinPackConfig {

    @Value("${app.coins.pack.small}")
    private int small;

    @Value("${app.coins.pack.medium}")
    private int medium;

    @Value("${app.coins.pack.large}")
    private int large;

    @Value("${app.coins.pack.price.small}")
    private BigDecimal priceSmall;

    @Value("${app.coins.pack.price.medium}")
    private BigDecimal priceMedium;

    @Value("${app.coins.pack.price.large}")
    private BigDecimal priceLarge;

    /**
     * Resolve the granted coin amount for a pack id.
     *
     * @param coinPack {@code small} | {@code medium} | {@code large}
     * @return the granted amount, or {@code 0} for an unknown/null pack (the
     *         wallet credit treats {@code <= 0} as a safe no-op).
     */
    public int amountFor(String coinPack) {
        if (coinPack == null) return 0;
        return switch (coinPack.toLowerCase()) {
            case "small"  -> small;
            case "medium" -> medium;
            case "large"  -> large;
            default -> 0;
        };
    }

    public int small()  { return small; }
    public int medium() { return medium; }
    public int large()  { return large; }

    /** The canonical ordered list of pack ids. */
    public static java.util.List<String> packIds() {
        return java.util.List.of("small", "medium", "large");
    }

    /**
     * Resolve the base (non-sale) EUR price for a pack id.
     *
     * @param coinPack {@code small} | {@code medium} | {@code large}
     * @return the base price, or {@code null} for an unknown/null pack.
     */
    public BigDecimal basePriceFor(String coinPack) {
        if (coinPack == null) return null;
        return switch (coinPack.toLowerCase()) {
            case "small"  -> priceSmall;
            case "medium" -> priceMedium;
            case "large"  -> priceLarge;
            default -> null;
        };
    }

    public BigDecimal priceSmall()  { return priceSmall; }
    public BigDecimal priceMedium() { return priceMedium; }
    public BigDecimal priceLarge()  { return priceLarge; }
}
