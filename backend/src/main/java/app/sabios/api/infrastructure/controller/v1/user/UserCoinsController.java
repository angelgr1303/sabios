package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.user.application.EmailVerificationGuard;
import app.sabios.core.wallet.application.query.CoinLedgerEntryView;
import app.sabios.core.wallet.application.query.WalletView;
import app.sabios.core.wallet.infrastructure.config.CoinRewardConfig;
import app.sabios.core.wallet.infrastructure.domain.model.coin.CoinLedgerEntryHibernateRepository;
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

    public UserCoinsController(
        Session session,
        CoinLedgerEntryHibernateRepository ledger,
        CommandBus bus,
        EmailVerificationGuard emailVerification,
        StripeClient stripeClient,
        CoinRewardConfig rewards
    ) {
        this.session = session;
        this.ledger = ledger;
        this.bus = bus;
        this.emailVerification = emailVerification;
        this.stripeClient = stripeClient;
        this.rewards = rewards;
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
            "matchCards", rewards.matchCards(),
            "globalCorrect", rewards.globalCorrect()
        );
    }

    @GetMapping("/balance")
    public WalletView balance(HttpServletRequest request) {
        SessionUser me = session.me(request);
        int balance = ledger.balanceFor(me.id());
        return new WalletView(me.id(), balance);
    }

    @GetMapping("/history")
    public List<CoinLedgerEntryView> history(
        @RequestParam(name = "limit", defaultValue = "50") int limit,
        @RequestParam(name = "offset", defaultValue = "0") int offset,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        int safeLimit = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
        int safeOffset = Math.max(offset, 0);
        return ledger.pageForUser(me.id(), safeLimit, safeOffset)
            .stream()
            .map(CoinLedgerEntryView::from)
            .toList();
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

        // Dev fallback: no Stripe price for this pack → no real charge. Mirrors
        // the premium devUnlock contract so the client shows a friendly message.
        if (!stripeClient.isCoinPackCheckoutConfigured(coinPack)) {
            return Map.of("devUnlock", true);
        }

        String url = (String) bus.handle(new CreateCheckoutSession(
            UUID.randomUUID().toString(), null, me.id(), null, "coinpack", coinPack
        ));
        return Map.of("checkoutUrl", url);
    }
}
