package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncTournament;
import app.sabios.core.ingestion.domain.dto.FootballDataTournament;
import app.sabios.core.tournament.domain.command.tournament.InitializeTournament;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Synchronizes a {@code Tournament} aggregate (per competition code) with
 * the upstream provider. Idempotent: refreshes metadata when present,
 * initializes the aggregate when absent.
 */
@Component
public class SyncTournamentHandler implements CommandHandler<SyncTournament> {

    private static final Logger log = LoggerFactory.getLogger(SyncTournamentHandler.class);

    private final FootballDataProvider provider;
    private final TournamentRepository tournaments;

    public SyncTournamentHandler(FootballDataProvider provider, TournamentRepository tournaments) {
        this.provider = provider;
        this.tournaments = tournaments;
    }

    // Tournament metadata changes infrequently but when it does (new edition /
    // dates) we evict the cached `currentAsView()` so the public landing
    // doesn't show stale start / end dates.
    @Override
    @CacheEvict(cacheNames = CacheConfig.PUBLIC_TOURNAMENT, allEntries = true)
    public Object handle(SyncTournament command) {
        String code = command.competitionCode();
        FootballDataTournament upstream = provider.fetchTournament(code);
        if (upstream == null) {
            log.warn("No tournament returned for competition code '{}'", code);
            return null;
        }

        tournaments.findByCode(code).ifPresentOrElse(
            existing -> existing.updateMetadata(upstream.name(), upstream.startDate(), upstream.endDate()),
            () -> {
                String id = UUID.randomUUID().toString();
                Tournament tournament = new Tournament(new InitializeTournament(
                    id,
                    upstream.externalId(),
                    code,
                    upstream.name(),
                    upstream.startDate(),
                    upstream.endDate()
                ));
                tournaments.save(tournament);
                log.info("Initialized tournament '{}' (code={}, externalId={})", upstream.name(), code, upstream.externalId());
            }
        );
        return null;
    }
}
