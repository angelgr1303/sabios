package app.sabios.core.prediction.infrastructure.domain.model;

import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class ScoringRuleHibernateRepository
    extends HibernateRepository<ScoringRule>
    implements ScoringRuleRepository {

    public ScoringRuleHibernateRepository() {
        super(ScoringRule.class);
    }

    @Override
    public Optional<ScoringRule> findByKey(String ruleKey) {
        return em.createQuery(
                "SELECT r FROM ScoringRule r WHERE r.ruleKey = :ruleKey",
                ScoringRule.class
            )
            .setParameter("ruleKey", ruleKey)
            .getResultStream()
            .findFirst();
    }
}
