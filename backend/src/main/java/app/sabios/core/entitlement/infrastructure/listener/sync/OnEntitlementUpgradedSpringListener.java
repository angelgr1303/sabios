package app.sabios.core.entitlement.infrastructure.listener.sync;

import app.sabios.core.entitlement.domain.event.EntitlementUpgradedToPro;
import app.sabios.core.league.domain.command.UpgradeLeagueToPro;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * When the entitlement aggregate flips to PRO (triggered by Stripe webhook),
 * propagate the upgrade to the league aggregate so its tier and member cap
 * update in lockstep.
 */
@Component
public class OnEntitlementUpgradedSpringListener {

    private final CommandBus bus;

    public OnEntitlementUpgradedSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<EntitlementUpgradedToPro> event) {
        EntitlementUpgradedToPro domainEvent = event.getDomainEvent();
        String leagueId = domainEvent.leagueId();
        if (leagueId == null) return;
        bus.handle(new UpgradeLeagueToPro(leagueId, domainEvent.tier()));
    }
}
