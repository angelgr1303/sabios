package app.sabios.core.prediction.infrastructure.domain.model;

import app.sabios.core.prediction.domain.model.LeagueScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class LeagueScoringRuleHibernateRepository
    extends HibernateRepository<LeagueScoringRule>
    implements LeagueScoringRuleRepository {

    public LeagueScoringRuleHibernateRepository() {
        super(LeagueScoringRule.class);
    }

    @Override
    public Optional<LeagueScoringRule> findByLeagueAndKey(String leagueId, String ruleKey) {
        return em.createQuery(
                "SELECT r FROM LeagueScoringRule r WHERE r.leagueId = :lid AND r.ruleKey = :k",
                LeagueScoringRule.class)
            .setParameter("lid", leagueId)
            .setParameter("k", ruleKey)
            .getResultStream()
            .findFirst();
    }

    @Override
    public List<LeagueScoringRule> findByLeague(String leagueId) {
        return em.createQuery(
                "SELECT r FROM LeagueScoringRule r WHERE r.leagueId = :lid ORDER BY r.ruleKey",
                LeagueScoringRule.class)
            .setParameter("lid", leagueId)
            .getResultList();
    }
}
