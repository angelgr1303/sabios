package app.sabios.payment.application.query;

import app.sabios.payment.domain.model.CoinPackPromo;
import app.sabios.payment.domain.model.CoinPackPromoRepository;
import app.sabios.payment.infrastructure.config.CoinPackConfig;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * Read-side helper that merges the static pack catalog
 * ({@link CoinPackConfig}) with admin sales ({@link CoinPackPromo}).
 *
 * <p>Single source of truth for "what price + which Stripe id applies right now"
 * so the admin listing, the user Tienda, and the checkout flow all agree. The
 * granted coin amount always comes from {@code CoinPackConfig} — promos never
 * touch it.</p>
 */
@Component
public class CoinPackCatalog {

    private final CoinPackConfig packs;
    private final CoinPackPromoRepository promos;

    public CoinPackCatalog(CoinPackConfig packs, CoinPackPromoRepository promos) {
        this.packs = packs;
        this.promos = promos;
    }

    /** Every pack, in catalog order, with its current sale state folded in. */
    public List<CoinPackView> all() {
        LocalDateTime now = LocalDateTime.now();
        return CoinPackConfig.packIds().stream()
            .map(id -> view(id, now))
            .toList();
    }

    /** A single pack view, or {@code null} for an unknown id. */
    public CoinPackView find(String packId) {
        if (packId == null) return null;
        String id = packId.toLowerCase();
        if (!CoinPackConfig.packIds().contains(id)) return null;
        return view(id, LocalDateTime.now());
    }

    /**
     * Resolve the discounted Stripe price id to charge for a pack, if an
     * effective promo supplies one. Returns {@link Optional#empty()} when there
     * is no effective promo, or it carries no Stripe price id — in which case
     * the caller charges the base price.
     */
    public Optional<String> effectiveSaleStripePriceId(String packId) {
        if (packId == null) return Optional.empty();
        return promos.findBy(packId.toLowerCase())
            .filter(p -> p.isEffectiveAt(LocalDateTime.now()))
            .map(CoinPackPromo::saleStripePriceId)
            .filter(s -> s != null && !s.isBlank());
    }

    private CoinPackView view(String id, LocalDateTime now) {
        int coins = packs.amountFor(id);
        var base = packs.basePriceFor(id);
        Optional<CoinPackPromo> promo = promos.findBy(id);
        if (promo.isEmpty()) {
            return new CoinPackView(id, coins, base, null, null, null, false, false);
        }
        CoinPackPromo p = promo.get();
        boolean onSale = p.isEffectiveAt(now);
        return new CoinPackView(
            id, coins, base,
            p.salePriceEur(), p.saleStripePriceId(), p.activeUntil(), p.active(), onSale
        );
    }
}
