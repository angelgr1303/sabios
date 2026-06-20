package app.sabios.core.prediction.command;

import app.sabios.core.prediction.application.scoring.MatchdayCompletion;

import java.util.List;
import java.util.Optional;

/**
 * Test fake for {@link MatchdayCompletion}. By default it reports every match as
 * belonging to no known matchday ({@code matchdayOf} empty), so
 * {@code ScorePredictionsForMatchHandler} never emits {@code MatchdayScored} —
 * keeping the pure scoring tests focused on the per-prediction path.
 */
final class FakeMatchdayCompletion implements MatchdayCompletion {

    /** Default: jornada desconocida → no MatchdayScored. */
    static FakeMatchdayCompletion incomplete() {
        return new FakeMatchdayCompletion();
    }

    @Override
    public Optional<MatchdayRef> matchdayOf(String matchId) {
        return Optional.empty();
    }

    @Override
    public boolean isMatchdayFinished(String competitionCode, String matchday) {
        return false;
    }

    @Override
    public List<String> matchIdsOf(String competitionCode, String matchday) {
        return List.of();
    }

    @Override
    public List<String> distinctMatchdays(String competitionCode) {
        return List.of();
    }
}
