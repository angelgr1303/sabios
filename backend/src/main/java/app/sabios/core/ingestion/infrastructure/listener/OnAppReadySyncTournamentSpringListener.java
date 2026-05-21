package app.sabios.core.ingestion.infrastructure.listener;

import app.sabios.core.ingestion.domain.command.SyncMatches;
import app.sabios.core.ingestion.domain.command.SyncScorers;
import app.sabios.core.ingestion.domain.command.SyncTeams;
import app.sabios.core.ingestion.domain.command.SyncTournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandBus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

/**
 * Bootstraps each configured tournament on the first app start.
 *
 * <p>For every competition code in {@code app.football.competition-codes}
 * that has NO existing tournament row, fires the full sync sequence.
 * Already-initialised competitions are left to the scheduler.
 */
@Component
public class OnAppReadySyncTournamentSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnAppReadySyncTournamentSpringListener.class);

    private final CommandBus bus;
    private final TournamentRepository tournaments;
    private final String apiKey;
    private final List<String> competitionCodes;

    public OnAppReadySyncTournamentSpringListener(
        CommandBus bus,
        TournamentRepository tournaments,
        @Value("${app.football.api-key:}") String apiKey,
        @Value("${app.football.competition-codes:WC}") String competitionCodesCsv
    ) {
        this.bus = bus;
        this.tournaments = tournaments;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.competitionCodes = parseCodes(competitionCodesCsv);
    }

    @EventListener
    public void onReady(ApplicationReadyEvent event) {
        if (apiKey.isBlank()) {
            log.info("Skipping initial sync: no football-data api key configured.");
            return;
        }
        for (String code : competitionCodes) {
            if (tournaments.findByCode(code).isPresent()) {
                log.info("Tournament '{}' already initialized — skipping.", code);
                continue;
            }
            log.info("No tournament for '{}' on startup; dispatching ingestion sequence.", code);
            try {
                bus.handle(new SyncTournament(code));
                bus.handle(new SyncTeams(code));
                bus.handle(new SyncMatches(code));
                bus.handle(new SyncScorers(code));
            } catch (Exception e) {
                log.warn("Initial sync failed for '{}': {}", code, e.getMessage());
            }
        }
    }

    private static List<String> parseCodes(String csv) {
        if (csv == null || csv.isBlank()) return List.of("WC");
        return Arrays.stream(csv.split(","))
            .map(String::trim)
            .filter(s -> !s.isBlank())
            .toList();
    }
}
