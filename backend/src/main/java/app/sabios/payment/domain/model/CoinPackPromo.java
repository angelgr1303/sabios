package app.sabios.payment.domain.model;

import app.sabios.shared.ddd.AggregateRoot;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * A quick, admin-set sale on one SabiCoins pack ({@code small|medium|large}).
 *
 * <p>Lets an admin drop a pack's price ahead of a big jornada to drive
 * purchases, then clear it afterwards. The promo NEVER changes the granted
 * coin amount — that stays server-authoritative in {@code app.coins.pack.*}.
 * It only overrides the displayed price and (optionally) which Stripe price id
 * the checkout charges.</p>
 *
 * <p>Identity is the pack id itself ({@code small|medium|large}), so there is
 * at most one promo row per pack: setting a new promo upserts the same row.</p>
 *
 * <p>Default state = no promo: when no row exists the pack reads at its base
 * price. A row can also be present-but-inactive ({@code active=false}) so an
 * admin can stage and toggle a sale. An <b>effective</b> promo is one that is
 * {@code active} AND not past its {@code activeUntil}.</p>
 */
@Entity
@Table(name = "coin_pack_promo")
@Access(AccessType.FIELD)
public class CoinPackPromo extends AggregateRoot {

    // The discounted price shown + (in dev) implied. Stored as a DECIMAL so
    // cents are exact (e.g. 7.99). Never null on an active promo.
    @Column(name = "sale_price_eur", precision = 10, scale = 2)
    private BigDecimal salePriceEur;

    // Optional Stripe price id used to actually charge the discounted amount in
    // prod. When null/blank, checkout falls back to the pack's base price id —
    // useful for staging a display-only sale, but the REAL charge would then be
    // the base price (admins must supply a discounted Stripe price to charge less).
    @Column(name = "sale_stripe_price_id", length = 255)
    private String saleStripePriceId;

    // Optional auto-expiry. Null = no expiry (until cleared/toggled off).
    @Column(name = "active_until")
    private LocalDateTime activeUntil;

    // Toggle independent of the row's existence, so a promo can be staged
    // inactive. Default true at the DB level for forward-safety.
    @Column(name = "active", columnDefinition = "boolean default true")
    private boolean active;

    protected CoinPackPromo() {
        // Hibernate requires a no-arg ctor.
    }

    /**
     * Create a promo for a pack. The {@code packId} ({@code small|medium|large})
     * is the aggregate id, guaranteeing one row per pack.
     */
    public CoinPackPromo(String packId, BigDecimal salePriceEur, String saleStripePriceId,
                         LocalDateTime activeUntil, boolean active) {
        super(packId);
        this.salePriceEur = salePriceEur;
        this.saleStripePriceId = blankToNull(saleStripePriceId);
        this.activeUntil = activeUntil;
        this.active = active;
    }

    /** Overwrite the promo fields (used when an admin re-sets an existing promo). */
    public void update(BigDecimal salePriceEur, String saleStripePriceId,
                       LocalDateTime activeUntil, boolean active) {
        this.salePriceEur = salePriceEur;
        this.saleStripePriceId = blankToNull(saleStripePriceId);
        this.activeUntil = activeUntil;
        this.active = active;
        touch();
    }

    /** Turn the promo off (clear). Keeps the row for history but deactivates it. */
    public void deactivate() {
        this.active = false;
        touch();
    }

    /**
     * @return {@code true} when this promo should currently apply: it is toggled
     *         {@code active} AND has no expiry or its expiry is still in the future.
     */
    public boolean isEffectiveAt(LocalDateTime now) {
        return active && (activeUntil == null || activeUntil.isAfter(now));
    }

    private static String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s;
    }

    // --- Accessors -------------------------------------------------------------

    /** The pack id ({@code small|medium|large}) — same as {@link #id()}. */
    public String packId()             { return id; }
    public BigDecimal salePriceEur()   { return salePriceEur; }
    public String saleStripePriceId()  { return saleStripePriceId; }
    public LocalDateTime activeUntil() { return activeUntil; }
    public boolean active()            { return active; }
}
