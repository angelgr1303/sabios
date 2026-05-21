package app.sabios.core.league.application.command.league;

import app.sabios.core.audit.application.AuditLog;
import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.command.UpgradeLeagueToPro;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.infrastructure.config.TierConfig;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UpgradeLeagueToProHandlerTest {

    @Mock LeagueRepository repository;
    @Mock AuditLog auditLog;

    @Test
    void upgrades_tier_and_increases_member_cap() {
        var tierConfig = new TierConfig(5, 2, 10, 5, 10, -1, -1, 15);
        var handler = new UpgradeLeagueToProHandler(repository, tierConfig, auditLog);

        var league = new League(
            new CreateLeague("league-1", "Los Sabios", "user-owner", null, null),
            "ABC123",
            8
        );
        when(repository.find("league-1")).thenReturn(league);

        handler.handle(new UpgradeLeagueToPro("league-1"));

        assertThat(league.tier().isPro()).isTrue();
        assertThat(league.maxMembers()).isEqualTo(10);
        verify(repository).save(league);
    }
}
