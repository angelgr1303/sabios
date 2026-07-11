package app.sabios.api.infrastructure.controller.v1.publicController;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.payment.domain.command.HandleRevenueCatWebhook;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public RevenueCat webhook receiver (native IAP → SabiCoins crediting).
 *
 * <p>The endpoint lives under the permitAll'ed {@code /api/v1/webhook/**}
 * surface. Authentication happens inside the handler by comparing the
 * {@code Authorization} header against {@code app.revenuecat.webhook-secret}
 * (configure the same value in the RevenueCat dashboard). The {@link AuditLog}
 * records every delivery before verification, mirroring the Stripe receiver.</p>
 */
@RestController
@RequestMapping("/api/v1/webhook/revenuecat")
public class RevenueCatWebhookController {

    private final CommandBus bus;
    private final AuditLog auditLog;

    public RevenueCatWebhookController(CommandBus bus, AuditLog auditLog) {
        this.bus = bus;
        this.auditLog = auditLog;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Void> receive(
        @RequestBody String rawPayload,
        @RequestHeader(value = "Authorization", required = false) String authorization,
        HttpServletRequest request
    ) {
        int payloadLen = rawPayload == null ? 0 : rawPayload.length();
        auditLog.recordAs(null, AuditAction.REVENUECAT_WEBHOOK_RECEIVED, "revenuecat:webhook",
            "bytes=" + payloadLen, request);
        bus.handle(new HandleRevenueCatWebhook(rawPayload, authorization));
        return ResponseEntity.ok().build();
    }
}
