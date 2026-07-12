package app.sabios.core.league.application;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Derives whether a league's season is OVER — the switch that turns the league
 * into a view-only archive (decisión de producto: al acabar la temporada la
 * liga se queda, con su gráfica y su histórico de predicciones, pero
 * "inservible": nada se puede jugar ni pagar).
 *
 * <p>A season is finished when the league's bound season has fixtures and NONE
 * of them can still be played ({@code scheduled} / {@code live} / {@code
 * postponed} count as playable). Legacy leagues without a bound season fall
 * back to "every fixture of the competition is done", which is correct while
 * only one season exists per competition and heals once the backfill runner
 * binds them.</p>
 *
 * <p>Derived on demand from the match table (no stored flag): the state flips
 * automatically when the last fixture finishes and can never drift.</p>
 */
@Service
public class LeagueSeasonState {

    private final LeagueRepository leagues;
    private final MatchRepository matches;

    public LeagueSeasonState(LeagueRepository leagues, MatchRepository matches) {
        this.leagues = leagues;
        this.matches = matches;
    }

    /** True when the league's season has fully finished (league is archive/view-only). */
    public boolean seasonFinished(String leagueId) {
        Optional<League> league = leagues.findBy(leagueId);
        return league.filter(this::seasonFinished).isPresent();
    }

    /** True when the league's season has fully finished (league is archive/view-only). */
    public boolean seasonFinished(League league) {
        List<Match> fixtures = matches.all().stream()
            .filter(m -> league.competitionCode().equals(m.competitionCode()))
            .filter(m -> league.seasonId() == null || league.seasonId().equals(m.seasonId()))
            .toList();
        if (fixtures.isEmpty()) {
            // Sin calendario todavía (p. ej. liga creada antes de que football-data
            // publique la temporada) la liga está por estrenar, no archivada.
            return false;
        }
        return fixtures.stream().noneMatch(LeagueSeasonState::playable);
    }

    /**
     * Latest season id known for a competition (max over its fixtures), or
     * {@code null} when the feed hasn't delivered season ids yet. Used to bind
     * new leagues to the season they will play.
     */
    public Integer currentSeason(String competitionCode) {
        return matches.all().stream()
            .filter(m -> competitionCode.equals(m.competitionCode()))
            .map(Match::seasonId)
            .filter(java.util.Objects::nonNull)
            .max(Comparator.naturalOrder())
            .orElse(null);
    }

    private static boolean playable(Match m) {
        String status = m.status().value();
        return "scheduled".equals(status) || "live".equals(status) || "postponed".equals(status);
    }
}
