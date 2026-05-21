package app.sabios.core.prediction.application.command;

import app.sabios.core.league.domain.exception.LeagueRequiresPlatinumException;
import app.sabios.core.league.domain.exception.NotLeagueOwnerException;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.application.query.ScoringRuleCatalog;
import app.sabios.core.prediction.domain.command.UpsertLeagueScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Upserts a per-league scoring override (Platinum-gated, owner-only).
 */
@Component
public class UpsertLeagueScoringRuleHandler implements CommandHandler<UpsertLeagueScoringRule> {

    private final LeagueRepository leagues;
    private final LeagueScoringRuleRepository overrides;

    public UpsertLeagueScoringRuleHandler(
        LeagueRepository leagues,
        LeagueScoringRuleRepository overrides
    ) {
        this.leagues = leagues;
        this.overrides = overrides;
    }

    @Override
    public Object handle(UpsertLeagueScoringRule command) {
        League league = leagues.find(command.leagueId());
        if (!league.tier().isPlatinum()) {
            throw new LeagueRequiresPlatinumException(command.leagueId());
        }
        if (!league.ownerUserId().equals(command.requesterUserId())) {
            throw new NotLeagueOwnerException(command.leagueId(), command.requesterUserId());
        }
        if (!ScoringRuleCatalog.all().containsKey(command.ruleKey())) {
            throw new IllegalArgumentException("Unknown ruleKey: " + command.ruleKey());
        }

        overrides.findByLeagueAndKey(command.leagueId(), command.ruleKey())
            .ifPresentOrElse(
                rule -> {
                    rule.setPoints(command.points());
                    overrides.save(rule);
                },
                () -> overrides.save(new LeagueScoringRule(
                    command.id(), command.leagueId(), command.ruleKey(), command.points()
                ))
            );
        return null;
    }
}
