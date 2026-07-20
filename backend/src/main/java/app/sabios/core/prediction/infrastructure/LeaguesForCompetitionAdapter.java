package app.sabios.core.prediction.infrastructure;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.application.LeaguesForCompetition;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Backs {@link LeaguesForCompetition} by filtering the league repository on the
 * competition code. Lives in the prediction context (not league) to keep the
 * dependency direction strict, mirroring {@link LeagueCompetitionAdapter}.
 *
 * <p>A null/blank competition code yields an empty list — the admin resolution
 * is club-competition only and never fans out to the World Cup by accident.</p>
 */
@Component
public class LeaguesForCompetitionAdapter implements LeaguesForCompetition {

    private final LeagueRepository leagues;

    public LeaguesForCompetitionAdapter(LeagueRepository leagues) {
        this.leagues = leagues;
    }

    @Override
    public List<String> leagueIdsFor(String competitionCode) {
        return matching(competitionCode).map(League::id).toList();
    }

    @Override
    public List<LeagueBinding> leaguesFor(String competitionCode) {
        return matching(competitionCode)
            .map(l -> new LeagueBinding(l.id(), l.seasonId()))
            .toList();
    }

    private Stream<League> matching(String competitionCode) {
        if (competitionCode == null || competitionCode.isBlank()) {
            return Stream.empty();
        }
        return leagues.all().stream()
            .filter(l -> Objects.equals(l.competitionCode(), competitionCode));
    }
}
