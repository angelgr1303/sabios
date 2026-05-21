package app.sabios.core.ingestion.infrastructure.schedule;

import app.sabios.core.ingestion.domain.command.SyncMatches;
import app.sabios.core.ingestion.domain.command.SyncScorers;
import app.sabios.core.ingestion.domain.command.SyncTeams;
import app.sabios.core.ingestion.domain.command.SyncTournament;
import app.sabios.shared.ddd.CommandBus;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Polls the football-data provider on a fixed delay.
 *
 * <p>Sync sequence: tournament → teams → matches → scorers. Each step runs
 * in its own command transaction so a partial failure doesn't roll back the
 * entire pipeline.
 *
 * <p>If {@code app.football.api-key} is blank, the scheduler logs a single
 * warning at startup and skips every tick so dev environments without a key
 * don't spam the upstream API.
 */
@Component
public class IngestionScheduler {

    private static final Logger log = LoggerFactory.getLogger(IngestionScheduler.class);

    private final CommandBus bus;
    private final String apiKey;

    public IngestionScheduler(CommandBus bus,
                              @Value("${app.football.api-key:}") String apiKey) {
        this.bus = bus;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
    }

    @PostConstruct
    void logStartup() {
        if (apiKey.isBlank()) {
            log.warn("football-data api key is blank — ingestion scheduler will skip every tick.");
        } else {
            log.info("football-data ingestion scheduler armed.");
        }
    }

    @Scheduled(fixedDelayString = "${app.football.poll-interval-ms:300000}")
    public void tick() {
        if (apiKey.isBlank()) return;
        try {
            bus.handle(new SyncTournament());
            bus.handle(new SyncTeams());
            bus.handle(new SyncMatches());
            bus.handle(new SyncScorers());
        } catch (Exception e) {
            log.warn("Ingestion tick failed: {}", e.getMessage());
        }
    }
}
