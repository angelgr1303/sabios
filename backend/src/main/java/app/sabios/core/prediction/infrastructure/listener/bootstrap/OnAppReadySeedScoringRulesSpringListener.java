package app.sabios.core.prediction.infrastructure.listener.bootstrap;

import app.sabios.core.prediction.domain.command.SeedScoringRules;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the {@code scoring_rule} table on first boot.
 *
 * <p>Listens to Spring Boot's {@link ApplicationReadyEvent}; if no rules
 * are present, dispatches {@link SeedScoringRules} through the
 * {@link CommandBus} so the seed is wrapped in its own transaction and
 * publishes {@code ScoringRulesSeeded}.
 */
@Component
public class OnAppReadySeedScoringRulesSpringListener {

    private final ScoringRuleRepository scoringRuleRepository;
    private final CommandBus bus;

    public OnAppReadySeedScoringRulesSpringListener(
        ScoringRuleRepository scoringRuleRepository,
        CommandBus bus
    ) {
        this.scoringRuleRepository = scoringRuleRepository;
        this.bus = bus;
    }

    @EventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void seedIfNeeded(ApplicationReadyEvent event) {
        // Always dispatch — the handler is idempotent (only inserts missing
        // rule keys). This way new rules added in a later release land on
        // boot without needing to wipe the table.
        bus.handle(new SeedScoringRules());
    }
}
