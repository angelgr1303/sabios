package app.sabios.core.prediction.domain.event;

import app.sabios.core.prediction.domain.command.SeedScoringRules;
import app.sabios.shared.ddd.DomainEvent;

public class ScoringRulesSeeded extends DomainEvent<SeedScoringRules> {

    public ScoringRulesSeeded() {
        super();
    }

    public ScoringRulesSeeded(SeedScoringRules command) {
        super(command);
    }
}
