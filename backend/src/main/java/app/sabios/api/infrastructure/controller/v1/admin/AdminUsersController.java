package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.admin.application.query.AdminPageResponse;
import app.sabios.core.admin.application.query.AdminUserView;
import app.sabios.core.admin.domain.command.GrantAdminRole;
import app.sabios.core.admin.domain.command.RevokeAdminRole;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.user.domain.command.DeleteMe;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.core.wallet.domain.command.CreditCoins;
import app.sabios.core.wallet.domain.command.DebitCoins;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntryRepository;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Admin Usuarios endpoints. Search + paginate users, flip admin role, force
 * anonymize (RGPD).
 */
@RestController
@RequestMapping("/api/v1/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUsersController {

    private final CommandBus bus;
    private final UserRepository userRepository;
    private final LeagueRepository leagueRepository;
    private final PredictionRepository predictionRepository;
    private final CoinLedgerEntryRepository coinLedger;

    public AdminUsersController(
        CommandBus bus,
        UserRepository userRepository,
        LeagueRepository leagueRepository,
        PredictionRepository predictionRepository,
        CoinLedgerEntryRepository coinLedger
    ) {
        this.bus = bus;
        this.userRepository = userRepository;
        this.leagueRepository = leagueRepository;
        this.predictionRepository = predictionRepository;
        this.coinLedger = coinLedger;
    }

    @GetMapping
    public AdminPageResponse<AdminUserView> list(
        @RequestParam(value = "q", required = false) String q,
        @RequestParam(value = "page", defaultValue = "0") int page,
        @RequestParam(value = "size", defaultValue = "25") int size,
        @RequestParam(value = "includeAnonymized", defaultValue = "false") boolean includeAnonymized
    ) {
        List<User> users = userRepository.search(q, page, size, includeAnonymized);
        long total = userRepository.countSearch(q, includeAnonymized);
        List<AdminUserView> rows = users.stream()
            .map(this::toView)
            .toList();
        return new AdminPageResponse<>(rows, total, page, size);
    }

    @PostMapping("/{id}/grant-admin")
    public Map<String, Object> grantAdmin(@PathVariable String id) {
        bus.handle(new GrantAdminRole(id));
        return Map.of("success", true);
    }

    @PostMapping("/{id}/revoke-admin")
    public Map<String, Object> revokeAdmin(@PathVariable String id) {
        bus.handle(new RevokeAdminRole(id));
        return Map.of("success", true);
    }

    @PostMapping("/{id}/anonymize")
    public Map<String, Object> anonymize(@PathVariable String id) {
        bus.handle(new DeleteMe(id));
        return Map.of("success", true);
    }

    /** Current SabiCoins balance for a user (sum of ledger deltas). */
    @GetMapping("/{id}/coins")
    public Map<String, Object> coins(@PathVariable String id) {
        return Map.of("balance", coinLedger.balanceFor(id));
    }

    /**
     * Manually adjust a user's SabiCoins. A positive {@code amount} credits,
     * a negative one debits (the absolute value). Each adjustment carries a
     * fresh UUID as its idempotency ref so repeated calls always apply.
     */
    @PostMapping("/{id}/coins/adjust")
    public Map<String, Object> adjustCoins(@PathVariable String id, @RequestBody AdjustCoinsRequest body) {
        int amount = body.amount() == null ? 0 : body.amount();
        String reason = (body.reason() == null || body.reason().isBlank()) ? null : body.reason().trim();
        String refId = UUID.randomUUID().toString();
        if (amount > 0) {
            bus.handle(new CreditCoins(id, amount, CoinReason.ADMIN_ADJUST, "admin", refId));
        } else if (amount < 0) {
            bus.handle(new DebitCoins(id, Math.abs(amount), CoinReason.ADMIN_ADJUST, "admin", refId));
        }
        return Map.of("balance", coinLedger.balanceFor(id), "reason", reason == null ? "" : reason);
    }

    private AdminUserView toView(User u) {
        List<String> leagues = leagueRepository.findAllForUser(u.id()).stream()
            .map(app.sabios.core.league.domain.model.League::name)
            .toList();
        return new AdminUserView(
            u.id(),
            u.email(),
            u.displayName(),
            u.avatarUrl(),
            u.emailVerified(),
            u.roles(),
            u.createdAt(),
            leagueRepository.countByOwner(u.id()),
            leagueRepository.countMembershipsForUser(u.id()),
            predictionRepository.countByUser(u.id()),
            coinLedger.balanceFor(u.id()),
            leagues
        );
    }

    public record AdjustCoinsRequest(Integer amount, String reason) {}
}
