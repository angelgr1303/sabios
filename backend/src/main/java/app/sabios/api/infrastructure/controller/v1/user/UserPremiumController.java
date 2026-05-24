package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.league.application.MembershipGuard;
import app.sabios.core.user.application.EmailVerificationGuard;
import app.sabios.payment.domain.command.CompleteCheckoutFromClient;
import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

/**
 * Thin controller for the premium upgrade flow.
 *
 * <p>{@code POST /checkout/{leagueId}} accepts the upgrade tier either in the
 * JSON body ({@code {"tier":"platinum"}}) or as a query param
 * ({@code ?tier=platinum}) for back-compat. Defaults to {@code pro}.
 *
 * <p>Checkout requires a verified email — we don't want to take money from a
 * user whose email we couldn't validate.</p>
 */
@RestController
@RequestMapping("/api/v1/user/premium")
public class UserPremiumController {

    private final CommandBus bus;
    private final Session session;
    private final EmailVerificationGuard emailVerification;
    private final MembershipGuard membershipGuard;
    private final AuditLog auditLog;

    public UserPremiumController(
        CommandBus bus,
        Session session,
        EmailVerificationGuard emailVerification,
        MembershipGuard membershipGuard,
        AuditLog auditLog
    ) {
        this.bus = bus;
        this.session = session;
        this.emailVerification = emailVerification;
        this.membershipGuard = membershipGuard;
        this.auditLog = auditLog;
    }

    @PostMapping("/checkout/{leagueId}")
    public Map<String, String> checkout(@PathVariable String leagueId,
                                        @RequestParam(value = "tier", required = false) String tierQuery,
                                        @RequestBody(required = false) CheckoutRequest body,
                                        HttpServletRequest request) {
        SessionUser me = session.me(request);
        emailVerification.requireVerified(me.id());
        membershipGuard.requireActiveMember(leagueId, me.id());
        String tier = resolveTier(tierQuery, body);
        String url = (String) bus.handle(new CreateCheckoutSession(
            UUID.randomUUID().toString(), leagueId, me.id(), tier
        ));
        return Map.of("checkoutUrl", url, "tier", tier);
    }

    private static String resolveTier(String fromQuery, CheckoutRequest body) {
        if (body != null && body.tier() != null && !body.tier().isBlank()) return body.tier();
        if (fromQuery != null && !fromQuery.isBlank()) return fromQuery;
        return "pro";
    }

    public record CheckoutRequest(String tier) {}

    /**
     * Client-driven completion. The Stripe success-redirect lands the user on
     * {@code /premium/success?session_id=cs_...&leagueId=...&tier=...}; the
     * frontend then calls this endpoint so we can verify {@code payment_status}
     * via the Stripe API and flip our local aggregate. Useful when webhooks
     * can't reach the backend (local dev / no Stripe CLI).
     */
    @PostMapping("/complete")
    public Map<String, Object> complete(@RequestBody CompleteRequest body, HttpServletRequest request) {
        SessionUser me = session.me(request);
        if (body == null || body.sessionId() == null || body.sessionId().isBlank()) {
            return Map.of("success", false, "error", "MISSING_SESSION_ID");
        }
        bus.handle(new CompleteCheckoutFromClient(body.sessionId(), me.id()));
        auditLog.record(AuditAction.STRIPE_CHECKOUT_COMPLETED,
            "stripeSession:" + body.sessionId(), null, request);
        return Map.of("success", true);
    }

    public record CompleteRequest(String sessionId) {}

    @GetMapping("/entitlement/{leagueId}")
    public ResponseEntity<Map<String, Object>> entitlement(@PathVariable String leagueId, HttpServletRequest request) {
        session.me(request);
        return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).body(Map.of(
            "success", false,
            "errors", java.util.List.of(Map.of(
                "code", "NOT_IMPLEMENTED",
                "message", "Entitlement read model is not available in this context yet."
            ))
        ));
    }
}
