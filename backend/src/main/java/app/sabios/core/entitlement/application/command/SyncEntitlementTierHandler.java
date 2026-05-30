package app.sabios.core.entitlement.application.command;

import app.sabios.core.entitlement.domain.command.SyncEntitlementTier;
import app.sabios.core.entitlement.domain.model.Entitlement;
import app.sabios.core.entitlement.domain.model.EntitlementRepository;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Mirrors an admin tier flip onto the entitlement aggregate.
 *
 * <p>Lenient by design: a missing entitlement row is logged and skipped rather
 * than thrown, so an admin's tier change on the league never fails because the
 * entitlement bookkeeping is absent.</p>
 */
@Component
public class SyncEntitlementTierHandler implements CommandHandler<SyncEntitlementTier> {

    private static final Logger log = LoggerFactory.getLogger(SyncEntitlementTierHandler.class);

    private final EntitlementRepository repository;

    public SyncEntitlementTierHandler(EntitlementRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(SyncEntitlementTier command) {
        Optional<Entitlement> maybe = repository.findByLeagueId(command.leagueId());
        if (maybe.isEmpty()) {
            log.warn("SyncEntitlementTier: no entitlement for league {} — skipping admin tier sync",
                command.leagueId());
            return null;
        }
        Entitlement entitlement = maybe.get();
        entitlement.applyAdminTier(LeagueTier.of(command.tier()));
        repository.save(entitlement);
        return null;
    }
}
