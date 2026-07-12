package app.sabios.core.league.infrastructure.listener;

import app.sabios.core.league.application.LeagueSeasonState;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Bootstrap idempotente: liga las ligas legacy (season_id NULL) a la temporada
 * actual de su competición. Las ligas nuevas se ligan al crearse; las creadas
 * antes del archivado-por-temporada necesitan este backfill para que, cuando la
 * temporada termine, pasen a modo consulta y NUNCA "revivan" al publicarse el
 * calendario de la temporada siguiente.
 *
 * <p>Reintenta en cada arranque: mientras football-data no haya entregado
 * season ids ({@code currentSeason == null}) las deja en NULL y el siguiente
 * boot las liga. {@code bindSeason} es set-once, así que re-ejecutar es no-op.</p>
 */
@Component
public class OnAppReadyBindLeagueSeasonSpringListener {

    private static final Logger log =
        LoggerFactory.getLogger(OnAppReadyBindLeagueSeasonSpringListener.class);

    private final LeagueRepository leagues;
    private final LeagueSeasonState seasonState;

    public OnAppReadyBindLeagueSeasonSpringListener(LeagueRepository leagues,
                                                    LeagueSeasonState seasonState) {
        this.leagues = leagues;
        this.seasonState = seasonState;
    }

    @EventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void bindLegacyLeagues(ApplicationReadyEvent event) {
        try {
            int bound = 0;
            for (League league : leagues.all()) {
                if (league.seasonId() != null) {
                    continue;
                }
                Integer current = seasonState.currentSeason(league.competitionCode());
                if (current == null) {
                    continue; // el feed aún no trae season ids — reintento en el próximo boot
                }
                league.bindSeason(current);
                leagues.save(league);
                bound++;
            }
            if (bound > 0) {
                log.info("[league-season] {} ligas legacy ligadas a su temporada actual", bound);
            }
        } catch (Exception e) {
            // Nunca tumbar el arranque por el backfill (p. ej. dialectos de test).
            log.warn("[league-season] backfill omitido: {}", e.getMessage());
        }
    }
}
