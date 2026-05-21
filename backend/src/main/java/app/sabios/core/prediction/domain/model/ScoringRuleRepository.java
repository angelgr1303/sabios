package app.sabios.core.prediction.domain.model;

import java.util.List;
import java.util.Optional;

public interface ScoringRuleRepository {

    ScoringRule save(ScoringRule rule);

    Optional<ScoringRule> findByKey(String ruleKey);

    List<ScoringRule> all();
}
