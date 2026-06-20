package app.sabios.core.prediction.infrastructure;

import app.sabios.core.prediction.application.scoring.MatchdayCompletion;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Backs {@link MatchdayCompletion} with the tournament {@link Match} aggregate.
 * Lives in the prediction context to keep the dependency direction strict
 * (tournament never imports prediction), mirroring {@link MatchSnapshotProviderAdapter}.
 */
@Component
public class MatchdayCompletionAdapter implements MatchdayCompletion {

    private final MatchRepository matches;

    public MatchdayCompletionAdapter(MatchRepository matches) {
        this.matches = matches;
    }

    @Override
    public Optional<MatchdayRef> matchdayOf(String matchId) {
        return matches.findBy(matchId)
            .map(m -> new MatchdayRef(m.competitionCode(), m.matchday()));
    }

    @Override
    public boolean isMatchdayFinished(String competitionCode, String matchday) {
        // A matchday is "done" once every fixture that can still be played has
        // finished. Postponed / cancelled games are excluded so they don't block
        // the per-matchday bonus indefinitely. There must be at least one playable
        // fixture (so an all-postponed matchday never reports complete).
        List<Match> playable = matchesOf(competitionCode, matchday).stream()
            .filter(m -> !m.status().isPostponed() && !m.status().isCancelled())
            .toList();
        return !playable.isEmpty() && playable.stream().allMatch(m -> m.status().isFinished());
    }

    @Override
    public List<String> matchIdsOf(String competitionCode, String matchday) {
        return matchesOf(competitionCode, matchday).stream().map(Match::id).toList();
    }

    @Override
    public List<String> distinctMatchdays(String competitionCode) {
        return matches.all().stream()
            .filter(m -> Objects.equals(m.competitionCode(), competitionCode))
            .map(Match::matchday)
            .filter(md -> md != null && !md.isBlank())
            .distinct()
            .toList();
    }

    private List<Match> matchesOf(String competitionCode, String matchday) {
        return matches.findByMatchday(matchday).stream()
            .filter(m -> Objects.equals(m.competitionCode(), competitionCode))
            .toList();
    }
}
