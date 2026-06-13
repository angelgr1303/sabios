package app.sabios.payment.application.query;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Read model for one SabiCoins pack, merging its server-authoritative catalog
 * data with any admin sale ({@link app.sabios.payment.domain.model.CoinPackPromo}).
 *
 * <p>{@code basePriceEur} is the standard price; {@code salePriceEur} (when
 * present) is the discounted price. {@code onSale} is the single flag the UI
 * uses to decide whether to render the strike-through + "OFERTA" badge — it is
 * {@code true} only when the promo is currently effective (active and not
 * expired), so the client never has to recompute expiry.</p>
 *
 * <p>{@code coins} is the granted amount and is NEVER changed by a promo.</p>
 */
public record CoinPackView(
    String id,
    int coins,
    BigDecimal basePriceEur,
    BigDecimal salePriceEur,
    String saleStripePriceId,
    LocalDateTime activeUntil,
    boolean active,
    boolean onSale
) {}
