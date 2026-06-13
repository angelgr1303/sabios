package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.wallet.application.query.CoinLedgerEntryView;
import app.sabios.core.wallet.application.query.WalletView;
import app.sabios.core.wallet.infrastructure.domain.model.coin.CoinLedgerEntryHibernateRepository;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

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

    private final Session session;
    private final CoinLedgerEntryHibernateRepository ledger;

    public UserCoinsController(Session session, CoinLedgerEntryHibernateRepository ledger) {
        this.session = session;
        this.ledger = ledger;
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
}
