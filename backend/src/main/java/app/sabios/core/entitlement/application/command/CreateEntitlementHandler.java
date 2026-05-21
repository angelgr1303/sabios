package app.sabios.core.entitlement.application.command;

import app.sabios.core.entitlement.domain.command.CreateEntitlement;
import app.sabios.core.entitlement.domain.model.Entitlement;
import app.sabios.core.entitlement.domain.model.EntitlementRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class CreateEntitlementHandler implements CommandHandler<CreateEntitlement> {

    private final EntitlementRepository repository;

    public CreateEntitlementHandler(EntitlementRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(CreateEntitlement command) {
        Entitlement entitlement = new Entitlement(command);
        repository.save(entitlement);
        return null;
    }
}
