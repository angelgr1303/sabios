package app.sabios.core.prediction.infrastructure;

import app.sabios.core.prediction.application.scoring.MatchSnapshot;
import app.sabios.core.prediction.application.scoring.MatchSnapshotProvider;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

/**
 * Adapter that backs the prediction-owned {@link MatchSnapshotProvider} port
 * with the canonical {@link Match} aggregate from the tournament context.
 *
 * <p>Lives in the prediction context (not tournament) to keep the dependency
 * direction strict: tournament never imports prediction, but prediction may
 * read tournament read-models since it logically depends on them.
 */
@Component
public class MatchSnapshotProviderAdapter implements MatchSnapshotProvider {

    private final MatchRepository matches;

    public MatchSnapshotProviderAdapter(MatchRepository matches) {
        this.matches = matches;
    }

    @Override
    public MatchSnapshot find(String matchId) {
        Match m = matches.find(matchId);
        Integer home = m.homeGoals();
        Integer away = m.awayGoals();
        if (home == null || away == null) {
            throw new IllegalStateException(
                "Match " + matchId + " has no final score yet; cannot build snapshot."
            );
        }
        return new MatchSnapshot(
            matchId, home, away,
            m.totalCards(), m.motmPlayerId(),
            parseScorers(m.scorerPlayerIds()), parseScorers(m.assisterPlayerIds()),
            m.resultDuration(), m.winnerTeamId()
        );
    }

    /**
     * Parses the persisted comma-separated player ids into a list, preserving
     * multiplicity (a player listed twice scored a brace / provided two assists)
     * so the match_scorer / match_assister rules can award points per goal or per
     * assist. {@code null} means the match has not been resolved with that data
     * yet (scoring is skipped); a non-null list (possibly empty for a 0-0) means
     * the admin has supplied the data and scoring may proceed.
     */
    private static List<String> parseScorers(String csv) {
        if (csv == null) return null;
        return Arrays.stream(csv.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toList();
    }
}
