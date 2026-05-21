package app.sabios.core.prediction.domain.model;

import java.util.List;
import java.util.Optional;

public interface LeagueScoringRuleRepository {

    LeagueScoringRule save(LeagueScoringRule rule);

    Optional<LeagueScoringRule> findByLeagueAndKey(String leagueId, String ruleKey);

    List<LeagueScoringRule> findByLeague(String leagueId);
}
