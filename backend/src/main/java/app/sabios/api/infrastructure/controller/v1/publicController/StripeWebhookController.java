package app.sabios.api.infrastructure.controller.v1.publicController;

import app.sabios.payment.domain.command.HandleStripeWebhook;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public Stripe webhook receiver.
 *
 * <p>The endpoint is permitAll'ed by {@code SecurityConfiguration} (foundation
 * agent). Signature verification happens inside the handler — invalid signatures
 * raise {@code InvalidStripeSignatureException} which the global exception
 * handler translates into a 4xx response.
 */
@RestController
@RequestMapping("/api/v1/webhook/stripe")
public class StripeWebhookController {

    private final CommandBus bus;

    public StripeWebhookController(CommandBus bus) {
        this.bus = bus;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Void> receive(
        @RequestBody String rawPayload,
        @RequestHeader("Stripe-Signature") String signature
    ) {
        bus.handle(new HandleStripeWebhook(rawPayload, signature));
        return ResponseEntity.ok().build();
    }
}
