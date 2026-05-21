package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.UpsertScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Insert or update a single scoring rule.
 */
@Component
public class UpsertScoringRuleHandler implements CommandHandler<UpsertScoringRule> {

    private final ScoringRuleRepository repository;

    public UpsertScoringRuleHandler(ScoringRuleRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(UpsertScoringRule command) {
        Optional<ScoringRule> existing = repository.findByKey(command.ruleKey());
        if (existing.isPresent()) {
            ScoringRule rule = existing.get();
            rule.setPoints(command.points());
            repository.save(rule);
            return rule.id();
        }
        ScoringRule rule = new ScoringRule(command);
        repository.save(rule);
        return rule.id();
    }
}
