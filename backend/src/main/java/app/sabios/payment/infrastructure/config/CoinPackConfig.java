package app.sabios.payment.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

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
}
