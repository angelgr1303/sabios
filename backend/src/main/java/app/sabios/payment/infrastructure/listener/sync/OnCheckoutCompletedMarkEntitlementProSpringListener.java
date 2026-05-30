package app.sabios.payment.infrastructure.listener.sync;

import app.sabios.core.entitlement.domain.command.MarkEntitlementPro;
import app.sabios.payment.domain.event.EntitlementUpgradedToPro;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Bridges {@code payment} → {@code core/entitlement}.
 *
 * <p>When a {@link app.sabios.payment.domain.model.CheckoutSession} flips to
 * completed (webhook OR client-driven complete), this listener dispatches
 * {@link MarkEntitlementPro} so the Entitlement aggregate updates. That
 * aggregate then publishes
 * {@code core.entitlement.domain.event.EntitlementUpgradedToPro}, which
 * {@link app.sabios.core.entitlement.infrastructure.listener.sync.OnEntitlementUpgradedSpringListener}
 * already handles by dispatching {@code UpgradeLeagueToPro}.
 *
 * <p>Without this bridge the chain was broken — the aggregate published a
 * payment-side event nobody listened to, so paid leagues never upgraded.
 */
@Component
public class OnCheckoutCompletedMarkEntitlementProSpringListener {

    private final CommandBus bus;

    public OnCheckoutCompletedMarkEntitlementProSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<EntitlementUpgradedToPro> event) {
        EntitlementUpgradedToPro domainEvent = event.getDomainEvent();
        var command = domainEvent.command(); // MarkCheckoutCompleted
        if (command == null) return;
        bus.handle(new MarkEntitlementPro(
            command.leagueId(),
            command.stripeSessionId(),
            command.userId(),
            command.tier()
        ));
    }
}
