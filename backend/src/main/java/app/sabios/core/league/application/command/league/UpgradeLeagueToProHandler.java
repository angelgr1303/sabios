package app.sabios.core.league.application.command.league;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.core.league.domain.command.UpgradeLeagueToPro;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.core.league.infrastructure.config.TierConfig;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class UpgradeLeagueToProHandler implements CommandHandler<UpgradeLeagueToPro> {

    private final LeagueRepository repository;
    private final TierConfig tierConfig;
    private final AuditLog auditLog;

    public UpgradeLeagueToProHandler(
        LeagueRepository repository,
        TierConfig tierConfig,
        AuditLog auditLog
    ) {
        this.repository = repository;
        this.tierConfig = tierConfig;
        this.auditLog = auditLog;
    }

    @Override
    public Object handle(UpgradeLeagueToPro command) {
        League league = repository.find(command.leagueId());
        LeagueTier purchased = LeagueTier.paidOrPro(command.tier());
        league.upgradeToPro(command, tierConfig.maxMembersFor(purchased));
        repository.save(league);
        // System-initiated (no HTTP request in context). Recorded with null
        // actor so reports can filter on "automated by Stripe webhook".
        auditLog.recordAs(null, AuditAction.LEAGUE_UPGRADED_PRO,
            "league:" + league.id(), null, null);
        return null;
    }
}
