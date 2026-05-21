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

import java.util.Arrays;
import java.util.List;

/**
 * Polls the football-data provider on a fixed delay for every configured
 * competition code (WC by default, optionally PD, PL, …).
 *
 * <p>Sync sequence per code: tournament → teams → matches → scorers. Each
 * step runs in its own command transaction so a partial failure doesn't
 * roll back the entire pipeline.
 */
@Component
public class IngestionScheduler {

    private static final Logger log = LoggerFactory.getLogger(IngestionScheduler.class);

    private final CommandBus bus;
    private final String apiKey;
    private final List<String> competitionCodes;

    public IngestionScheduler(CommandBus bus,
                              @Value("${app.football.api-key:}") String apiKey,
                              @Value("${app.football.competition-codes:WC}") String competitionCodesCsv) {
        this.bus = bus;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.competitionCodes = parseCodes(competitionCodesCsv);
    }

    @PostConstruct
    void logStartup() {
        if (apiKey.isBlank()) {
            log.warn("football-data api key is blank — ingestion scheduler will skip every tick.");
        } else {
            log.info("football-data ingestion scheduler armed for competitions: {}", competitionCodes);
        }
    }

    @Scheduled(fixedDelayString = "${app.football.poll-interval-ms:300000}")
    public void tick() {
        if (apiKey.isBlank()) return;
        for (String code : competitionCodes) {
            try {
                bus.handle(new SyncTournament(code));
                bus.handle(new SyncTeams(code));
                bus.handle(new SyncMatches(code));
                bus.handle(new SyncScorers(code));
            } catch (Exception e) {
                log.warn("Ingestion tick failed for {}: {}", code, e.getMessage());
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
