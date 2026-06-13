package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.admin.application.query.AdminCheckoutSessionView;
import app.sabios.core.admin.application.query.AdminPageResponse;
import app.sabios.core.admin.domain.command.ForceCompleteCheckout;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.payment.domain.model.CheckoutSession;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Admin Pagos endpoints. Lists Stripe checkout sessions and offers a
 * "force-complete" escape hatch when a webhook never landed.
 */
@RestController
@RequestMapping("/api/v1/admin/checkout-sessions")
@PreAuthorize("hasRole('ADMIN')")
public class AdminPaymentsController {

    private final CommandBus bus;
    private final CheckoutSessionRepository checkoutSessionRepository;
    private final LeagueRepository leagueRepository;
    private final UserRepository userRepository;

    public AdminPaymentsController(
        CommandBus bus,
        CheckoutSessionRepository checkoutSessionRepository,
        LeagueRepository leagueRepository,
        UserRepository userRepository
    ) {
        this.bus = bus;
        this.checkoutSessionRepository = checkoutSessionRepository;
        this.leagueRepository = leagueRepository;
        this.userRepository = userRepository;
    }

    @GetMapping
    public AdminPageResponse<AdminCheckoutSessionView> list(
        @RequestParam(value = "status", required = false) String status,
        @RequestParam(value = "page", defaultValue = "0") int page,
        @RequestParam(value = "size", defaultValue = "25") int size
    ) {
        List<CheckoutSession> sessions = checkoutSessionRepository.findPage(status, page, size);
        long total = checkoutSessionRepository.countPage(status);
        List<AdminCheckoutSessionView> rows = sessions.stream()
            .map(this::toView)
            .toList();
        return new AdminPageResponse<>(rows, total, page, size);
    }

    @PostMapping("/{id}/mark-completed")
    public Map<String, Object> markCompleted(@PathVariable String id) {
        bus.handle(new ForceCompleteCheckout(id));
        return Map.of("success", true);
    }

    private AdminCheckoutSessionView toView(CheckoutSession cs) {
        // Coin-pack checkouts are user-global and carry no leagueId.
        String leagueName = cs.leagueId() == null
            ? "(SabiCoins)"
            : leagueRepository.findBy(cs.leagueId())
                .map(l -> l.name())
                .orElse("(eliminada)");
        String userEmail = userRepository.findBy(cs.userId())
            .map(u -> u.email())
            .orElse("(eliminado)");
        return new AdminCheckoutSessionView(
            cs.id(),
            cs.stripeSessionId(),
            cs.leagueId(),
            leagueName,
            cs.userId(),
            userEmail,
            cs.status().value(),
            cs.createdAt(),
            cs.completedAt()
        );
    }
}
