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

/**
 * Bootstraps the tournament dataset the first time the app starts.
 *
 * <p>Runs once on {@link ApplicationReadyEvent}; fires the full sync sequence
 * only if no tournament exists yet AND the API key is configured.
 */
@Component
public class OnAppReadySyncTournamentSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnAppReadySyncTournamentSpringListener.class);

    private final CommandBus bus;
    private final TournamentRepository tournaments;
    private final String apiKey;

    public OnAppReadySyncTournamentSpringListener(CommandBus bus,
                                                  TournamentRepository tournaments,
                                                  @Value("${app.football.api-key:}") String apiKey) {
        this.bus = bus;
        this.tournaments = tournaments;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
    }

    @EventListener
    public void onReady(ApplicationReadyEvent event) {
        if (apiKey.isBlank()) {
            log.info("Skipping initial tournament sync: no football-data api key configured.");
            return;
        }
        if (tournaments.findCurrent().isPresent()) {
            log.info("Tournament already initialized — skipping initial sync.");
            return;
        }
        log.info("No tournament found on startup; dispatching initial ingestion sequence.");
        try {
            bus.handle(new SyncTournament());
            bus.handle(new SyncTeams());
            bus.handle(new SyncMatches());
            bus.handle(new SyncScorers());
        } catch (Exception e) {
            log.warn("Initial tournament sync failed: {}", e.getMessage());
        }
    }
}
