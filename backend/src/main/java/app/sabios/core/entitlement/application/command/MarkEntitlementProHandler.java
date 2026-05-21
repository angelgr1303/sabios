package app.sabios.core.entitlement.application.command;

import app.sabios.core.entitlement.domain.command.MarkEntitlementPro;
import app.sabios.core.entitlement.domain.model.Entitlement;
import app.sabios.core.entitlement.domain.model.EntitlementRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class MarkEntitlementProHandler implements CommandHandler<MarkEntitlementPro> {

    private final EntitlementRepository repository;

    public MarkEntitlementProHandler(EntitlementRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(MarkEntitlementPro command) {
        Entitlement entitlement = repository.findByLeagueId(command.leagueId())
            .orElseThrow(() -> new IllegalStateException(
                "No entitlement exists for league: " + command.leagueId()));

        entitlement.markPro(command);
        repository.save(entitlement);
        return null;
    }
}
