package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncTeams;
import app.sabios.core.ingestion.domain.dto.FootballDataTeam;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

/**
 * Synchronizes teams against the upstream provider.
 *
 * <p>For each upstream team we look up by external id, creating it when
 * absent and updating mutable fields (code, name, crest, group) when present.
 */
@Component
public class SyncTeamsHandler implements CommandHandler<SyncTeams> {

    private static final Logger log = LoggerFactory.getLogger(SyncTeamsHandler.class);

    private final FootballDataProvider provider;
    private final TeamRepository teams;
    private final TournamentRepository tournaments;
    private final String competitionCode;

    public SyncTeamsHandler(FootballDataProvider provider,
                            TeamRepository teams,
                            TournamentRepository tournaments,
                            @Value("${app.football.competition-code:WC}") String competitionCode) {
        this.provider = provider;
        this.teams = teams;
        this.tournaments = tournaments;
        this.competitionCode = competitionCode;
    }

    @Override
    public Object handle(SyncTeams command) {
        Tournament tournament = tournaments.findCurrent().orElse(null);
        if (tournament == null) {
            log.warn("Skipping team sync: tournament has not been initialized yet.");
            return null;
        }

        List<FootballDataTeam> upstream = provider.fetchTeams(competitionCode);
        for (FootballDataTeam t : upstream) {
            teams.findByExternalId(t.externalId()).ifPresentOrElse(
                existing -> existing.updateProfile(t.code(), t.name(), t.crestUrl(), t.groupKey()),
                () -> {
                    Team created = new Team(
                        UUID.randomUUID().toString(),
                        t.externalId(),
                        t.code(),
                        t.name(),
                        t.crestUrl(),
                        t.groupKey(),
                        tournament.id()
                    );
                    teams.save(created);
                }
            );
        }
        return null;
    }
}
