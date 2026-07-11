package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.user.application.EmailVerificationGuard;
import app.sabios.core.wallet.application.query.CoinLedgerEntryView;
import app.sabios.core.wallet.domain.command.ClaimVideoReward;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntry;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.core.wallet.application.query.WalletView;
import app.sabios.core.wallet.infrastructure.config.CoinRewardConfig;
import app.sabios.core.wallet.infrastructure.domain.model.coin.CoinLedgerEntryHibernateRepository;
import app.sabios.payment.application.query.CoinPackCatalog;
import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.payment.infrastructure.StripeClient;
import app.sabios.shared.ddd.CommandBus;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Thin user-facing read controller for the SabiCoins wallet.
 *
 * <p>Reads use the {@code Hibernate} repo directly (CQRS read seam), consistent
 * with {@code UserLeaguesController}. The balance is the authoritative ledger
 * sum ({@code balanceFor}); the {@code coin_account} row is a fast cache that
 * the credit/debit commands keep in step.</p>
 *
 * <p>Routes:
 * <ul>
 *   <li>{@code GET /api/v1/user/coins/balance}  → {@link WalletView}</li>
 *   <li>{@code GET /api/v1/user/coins/history}  → page of {@link CoinLedgerEntryView}</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/user/coins")
public class UserCoinsController {

    private static final int MAX_PAGE_SIZE = 100;

    private static final Set<String> VALID_PACKS = Set.of("small", "medium", "large");

    private final Session session;
    private final CoinLedgerEntryHibernateRepository ledger;
    private final CommandBus bus;
    private final EmailVerificationGuard emailVerification;
    private final StripeClient stripeClient;
    private final CoinRewardConfig rewards;
    private final CoinPackCatalog packCatalog;
    private final Clock clock;

    public UserCoinsController(
        Session session,
        CoinLedgerEntryHibernateRepository ledger,
        CommandBus bus,
        EmailVerificationGuard emailVerification,
        StripeClient stripeClient,
        CoinRewardConfig rewards,
        CoinPackCatalog packCatalog,
        Clock clock
    ) {
        this.session = session;
        this.ledger = ledger;
        this.bus = bus;
        this.emailVerification = emailVerification;
        this.stripeClient = stripeClient;
        this.rewards = rewards;
        this.packCatalog = packCatalog;
        this.clock = clock;
    }

    /**
     * The fixed SabiCoins awarded for getting each kind of prediction right, so
     * the app can tell users exactly what they earn. App-level constants (not
     * per-league); see {@link CoinRewardConfig}.
     */
    @GetMapping("/rewards")
    public Map<String, Integer> rewards() {
        return Map.of(
            "matchExact", rewards.matchExact(),
            "matchOutcome", rewards.matchOutcome(),
            "matchMvp", rewards.matchMvp(),
            "matchScorer", rewards.matchScorer(),
            "matchAssister", rewards.matchAssister(),
            "matchCards", rewards.matchCards(),
            "globalCorrect", rewards.globalCorrect()
        );
    }

    /**
     * The purchasable SabiCoins packs with their CURRENT prices, so the Tienda
     * reflects any admin sale. Each row: {@code {id, coins, basePriceEur,
     * salePriceEur?, onSale}}. The granted coin amount and pricing are
     * server-authoritative; the Stripe price id is intentionally NOT exposed.
     */
    @GetMapping("/packs")
    public List<Map<String, Object>> packs() {
        return packCatalog.all().stream()
            .map(p -> {
                java.util.LinkedHashMap<String, Object> row = new java.util.LinkedHashMap<>();
                row.put("id", p.id());
                row.put("coins", p.coins());
                row.put("basePriceEur", p.basePriceEur());
                // Only surface the sale price when the promo is actually live.
                row.put("salePriceEur", p.onSale() ? p.salePriceEur() : null);
                row.put("onSale", p.onSale());
                return (Map<String, Object>) row;
            })
            .toList();
    }

    @GetMapping("/balance")
    public WalletView balance(HttpServletRequest request) {
        SessionUser me = session.me(request);
        int balance = ledger.balanceFor(me.id());
        return new WalletView(me.id(), balance);
    }

    /**
     * One newest-first page of the caller's coin ledger, paginated by
     * {@code limit}/{@code offset}. Heavy spenders/buyers can accumulate
     * thousands of rows, so the Tienda pulls the ledger progressively
     * (infinite scroll) instead of all at once.
     *
     * <p>Returns {@code {rows, limit, offset, hasMore}}. {@code hasMore} tells
     * the client whether another page exists, computed by peeking one row past
     * the page (fetch {@code limit + 1}, trim) — no extra COUNT query, so a user
     * with a huge ledger pays only for the page they see.</p>
     */
    @GetMapping("/history")
    public Map<String, Object> history(
        @RequestParam(name = "limit", defaultValue = "50") int limit,
        @RequestParam(name = "offset", defaultValue = "0") int offset,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        int safeLimit = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
        int safeOffset = Math.max(offset, 0);

        // Peek one extra row to learn if a further page exists, without a COUNT.
        List<CoinLedgerEntry> fetched = ledger.pageForUser(me.id(), safeLimit + 1, safeOffset);
        boolean hasMore = fetched.size() > safeLimit;
        List<CoinLedgerEntryView> rows = fetched.stream()
            .limit(safeLimit)
            .map(CoinLedgerEntryView::from)
            .toList();

        java.util.LinkedHashMap<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("rows", rows);
        out.put("limit", safeLimit);
        out.put("offset", safeOffset);
        out.put("hasMore", hasMore);
        return out;
    }

    /**
     * Start a Stripe Checkout for a SabiCoins pack.
     *
     * <p>{@code POST /api/v1/user/coins/checkout/{pack}} where {@code pack} is
     * {@code small} | {@code medium} | {@code large}. Like the premium upgrade,
     * checkout requires a verified email — we don't take money from a user whose
     * email we couldn't validate.</p>
     *
     * <p>Returns {@code { "checkoutUrl": "https://..." }} normally. When Stripe
     * is not configured for this pack (dev), returns {@code { "devUnlock": true }}
     * and does NOT create a Stripe session — the client refetches the wallet.</p>
     */
    @PostMapping("/checkout/{pack}")
    public Map<String, Object> checkout(@PathVariable String pack, HttpServletRequest request) {
        SessionUser me = session.me(request);
        emailVerification.requireVerified(me.id());

        String coinPack = pack == null ? "" : pack.toLowerCase();
        if (!VALID_PACKS.contains(coinPack)) {
            throw new IllegalArgumentException("Unknown coin pack: " + pack);
        }

        // An active admin sale may supply a discounted Stripe price id to charge
        // instead of the base price. Resolved server-side — never from the client.
        String salePriceId = packCatalog.effectiveSaleStripePriceId(coinPack).orElse(null);

        // Dev fallback: no Stripe price for this pack → no real charge. Mirrors
        // the premium devUnlock contract so the client shows a friendly message.
        // A sale that carries its own (configured) Stripe price still charges.
        boolean configured = (salePriceId != null) || stripeClient.isCoinPackCheckoutConfigured(coinPack);
        if (!configured) {
            return Map.of("devUnlock", true);
        }

        String url = (String) bus.handle(new CreateCheckoutSession(
            UUID.randomUUID().toString(), null, me.id(), null, "coinpack", coinPack, salePriceId
        ));
        return Map.of("checkoutUrl", url);
    }

    /**
     * Today's rewarded-video state for the caller, so the Tienda can show
     * "{remaining}/{cap} restantes" and disable the button when none remain.
     * Read-only: {@code {reward, cap, usedToday, remaining}} where the cap is per
     * user per calendar day (app timezone). The POST is still authoritative.
     */
    @GetMapping("/reward-video")
    public Map<String, Object> rewardVideoState(HttpServletRequest request) {
        SessionUser me = session.me(request);
        int cap = rewards.videoDailyCap();
        int used = ledger.countByUserAndReasonSince(
            me.id(), CoinReason.REWARD_VIDEO, LocalDate.now(clock).atStartOfDay());
        return Map.of(
            "reward", rewards.videoReward(),
            "cap", cap,
            "usedToday", used,
            "remaining", Math.max(0, cap - used)
        );
    }

    /**
     * Credit the SabiCoins reward for watching a rewarded video ad.
     *
     * <p>Authoritative daily cap: the {@code (cap+1)}-th claim of the day is
     * rejected with HTTP 409 ({@code VIDEO_REWARD_CAP_REACHED}) — the client
     * cannot bypass it. Returns {@code {applied, granted, balance, cap,
     * usedToday, remaining}} on success.</p>
     */
    @PostMapping("/reward-video")
    public Object rewardVideo(HttpServletRequest request) {
        SessionUser me = session.me(request);
        return bus.handle(new ClaimVideoReward(me.id()));
    }
}
