package app.sabios.core.entitlement.infrastructure.listener.sync;

import app.sabios.core.entitlement.domain.command.SyncEntitlementTier;
import app.sabios.core.league.domain.event.LeagueTierChangedByAdmin;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * When an admin manually flips a league's tier ({@code SetLeagueTier} →
 * {@code League.applyAdminTier}), keep the entitlement aggregate in lockstep so
 * the payments record and the league never disagree on a league's tier.
 *
 * <p>Mirrors {@link OnEntitlementUpgradedSpringListener} (which handles the
 * paid path); this is the no-payment admin path.</p>
 */
@Component
public class OnLeagueTierChangedByAdminSpringListener {

    private final CommandBus bus;

    public OnLeagueTierChangedByAdminSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<LeagueTierChangedByAdmin> event) {
        LeagueTierChangedByAdmin domainEvent = event.getDomainEvent();
        String leagueId = domainEvent.leagueId();
        String newTier = domainEvent.newTier();
        if (leagueId == null || newTier == null) return;
        bus.handle(new SyncEntitlementTier(leagueId, newTier));
    }
}
