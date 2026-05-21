package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncTournament;
import app.sabios.core.ingestion.domain.dto.FootballDataTournament;
import app.sabios.core.tournament.domain.command.tournament.InitializeTournament;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Synchronizes the singleton {@code Tournament} aggregate with the upstream
 * provider.
 *
 * <p>Initializes the aggregate on first run (when {@code findCurrent()} is
 * empty), otherwise refreshes the mutable metadata fields. We never call
 * {@code bus.handle()} from inside this handler — the load → mutate → save
 * pattern operates directly on the repository.
 */
@Component
public class SyncTournamentHandler implements CommandHandler<SyncTournament> {

    private static final Logger log = LoggerFactory.getLogger(SyncTournamentHandler.class);

    private final FootballDataProvider provider;
    private final TournamentRepository tournaments;
    private final String competitionCode;

    public SyncTournamentHandler(FootballDataProvider provider,
                                 TournamentRepository tournaments,
                                 @Value("${app.football.competition-code:WC}") String competitionCode) {
        this.provider = provider;
        this.tournaments = tournaments;
        this.competitionCode = competitionCode;
    }

    @Override
    public Object handle(SyncTournament command) {
        FootballDataTournament upstream = provider.fetchTournament(competitionCode);
        if (upstream == null) {
            log.warn("No tournament returned for competition code '{}'", competitionCode);
            return null;
        }

        tournaments.findCurrent().ifPresentOrElse(
            existing -> existing.updateMetadata(upstream.name(), upstream.startDate(), upstream.endDate()),
            () -> {
                String id = UUID.randomUUID().toString();
                Tournament tournament = new Tournament(new InitializeTournament(
                    id,
                    upstream.externalId(),
                    upstream.name(),
                    upstream.startDate(),
                    upstream.endDate()
                ));
                tournaments.save(tournament);
                log.info("Initialized tournament '{}' (externalId={})", upstream.name(), upstream.externalId());
            }
        );
        return null;
    }
}
