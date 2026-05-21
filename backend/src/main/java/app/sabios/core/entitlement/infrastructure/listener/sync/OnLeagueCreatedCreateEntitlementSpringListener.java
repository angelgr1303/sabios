package app.sabios.core.entitlement.infrastructure.listener.sync;

import app.sabios.core.entitlement.domain.command.CreateEntitlement;
import app.sabios.core.league.domain.event.LeagueCreated;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.UUID;

/**
 * Provisions a default {@code free} {@link app.sabios.core.entitlement.domain.model.Entitlement}
 * for every freshly created league.
 *
 * <p>Runs {@code AFTER_COMMIT} in a fresh transaction so:</p>
 * <ul>
 *   <li>The league row is guaranteed to exist before we read it.</li>
 *   <li>A failure here does not roll back the league creation.</li>
 *   <li>The new {@code CreateEntitlement} command participates in its own
 *       transaction (driven by {@link CommandBus#handle}).</li>
 * </ul>
 */
@Component
public class OnLeagueCreatedCreateEntitlementSpringListener {

    private final CommandBus bus;

    public OnLeagueCreatedCreateEntitlementSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<LeagueCreated> event) {
        LeagueCreated domainEvent = event.getDomainEvent();
        String leagueId = domainEvent.command() != null ? domainEvent.command().id() : null;
        if (leagueId == null) return;
        bus.handle(new CreateEntitlement(UUID.randomUUID().toString(), leagueId));
    }
}
