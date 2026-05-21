package app.sabios.core.prediction.infrastructure.domain.model;

import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.shared.ddd.HibernateRepository;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class ScoringRuleHibernateRepository
    extends HibernateRepository<ScoringRule>
    implements ScoringRuleRepository {

    public ScoringRuleHibernateRepository() {
        super(ScoringRule.class);
    }

    @Override
    @Cacheable(cacheNames = CacheConfig.SCORING_RULES, key = "'key:' + #ruleKey")
    public Optional<ScoringRule> findByKey(String ruleKey) {
        return em.createQuery(
                "SELECT r FROM ScoringRule r WHERE r.ruleKey = :ruleKey",
                ScoringRule.class
            )
            .setParameter("ruleKey", ruleKey)
            .getResultStream()
            .findFirst();
    }

    @Override
    @Cacheable(cacheNames = CacheConfig.SCORING_RULES, key = "'all'")
    public List<ScoringRule> all() {
        return super.all();
    }
}
