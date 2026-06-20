package app.sabios.core.prediction.infrastructure;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.tournament.domain.model.tournament.CompetitionFormat;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import org.springframework.stereotype.Component;

/**
 * Resolves a league's competition + format by joining the league bounded
 * context (for {@code competitionCode}) with the tournament bounded context
 * (for the {@code CompetitionFormat}). Mirrors {@link LeagueReopenStateAdapter} —
 * a data-level (id reference) read across contexts, never a JPA association.
 *
 * <p><b>SAFETY — fail to WC:</b> a missing league or tournament yields the legacy
 * World Cup behaviour (code {@code WC}, format {@code wc_groups_ko}). The format
 * is derived from the league's competition code so it is correct even before the
 * matching tournament row has been ingested.</p>
 */
@Component
public class LeagueCompetitionAdapter implements LeagueCompetition {

    private final LeagueRepository leagues;
    private final TournamentRepository tournaments;

    public LeagueCompetitionAdapter(LeagueRepository leagues, TournamentRepository tournaments) {
        this.leagues = leagues;
        this.tournaments = tournaments;
    }

    @Override
    public String competitionCode(String leagueId) {
        return leagues.findBy(leagueId).map(League::competitionCode).orElse("WC");
    }

    @Override
    public String format(String leagueId) {
        return resolveFormat(leagueId).value();
    }

    @Override
    public boolean locksPerMatchday(String leagueId) {
        return resolveFormat(leagueId).locksPerMatchday();
    }

    @Override
    public boolean hasGroupStage(String leagueId) {
        return resolveFormat(leagueId).hasGroupStage();
    }

    @Override
    public int splits(String leagueId) {
        // Fail to 1 (single full-season window) for a missing league.
        return leagues.findBy(leagueId).map(League::splits).orElse(1);
    }

    private CompetitionFormat resolveFormat(String leagueId) {
        String code = competitionCode(leagueId);
        // Prefer the tournament's persisted format; fall back to deriving it from
        // the code (correct even if the tournament row isn't ingested yet).
        return tournaments.findByCode(code)
            .map(t -> t.format())
            .orElseGet(() -> CompetitionFormat.forCompetitionCode(code));
    }
}
