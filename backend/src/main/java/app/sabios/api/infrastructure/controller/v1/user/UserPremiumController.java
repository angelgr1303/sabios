package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

/**
 * Thin controller for the premium upgrade flow.
 *
 * <ul>
 *   <li>{@code POST /checkout/{leagueId}?tier=pro|platinum} — dispatches
 *       {@link CreateCheckoutSession} and returns the hosted Stripe URL.</li>
 *   <li>{@code GET /entitlement/{leagueId}} — returns 501 in P0; the entitlement read
 *       repository is owned by a sibling context.</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/user/premium")
public class UserPremiumController {

    private final CommandBus bus;
    private final Session session;

    public UserPremiumController(CommandBus bus, Session session) {
        this.bus = bus;
        this.session = session;
    }

    @PostMapping("/checkout/{leagueId}")
    public Map<String, String> checkout(@PathVariable String leagueId,
                                        @RequestParam(value = "tier", defaultValue = "pro") String tier,
                                        HttpServletRequest request) {
        SessionUser me = session.me(request);
        String url = (String) bus.handle(new CreateCheckoutSession(
            UUID.randomUUID().toString(), leagueId, me.id(), tier
        ));
        return Map.of("checkoutUrl", url, "tier", tier);
    }

    // TODO(merge): integrate with entitlement read repo from sibling context.
    @GetMapping("/entitlement/{leagueId}")
    public ResponseEntity<Map<String, Object>> entitlement(@PathVariable String leagueId) {
        return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).body(Map.of(
            "success", false,
            "errors", java.util.List.of(Map.of(
                "code", "NOT_IMPLEMENTED",
                "message", "Entitlement read model is not available in this context yet."
            ))
        ));
    }
}
