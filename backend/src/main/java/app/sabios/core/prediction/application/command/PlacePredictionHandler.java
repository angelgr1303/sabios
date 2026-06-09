package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpdatePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.Set;

/**
 * Upsert handler. Loads any existing prediction in the
 * {@code (userId, leagueId, type, targetId)} slot — if found, applies an
 * {@link UpdatePrediction} (which respects the lock); otherwise creates a
 * brand-new aggregate.
 *
 * <p>Match-bound prediction types ({@code match_exact}, {@code match_mvp},
 * {@code match_cards}) are rejected after the match has kicked off.</p>
 */
@Component
public class PlacePredictionHandler implements CommandHandler<PlacePrediction> {

    private static final Set<String> MATCH_BOUND_TYPES = Set.of("match_exact", "match_mvp", "match_cards", "match_scorer");

    private final PredictionRepository repository;
    private final MatchRepository matchRepository;

    public PlacePredictionHandler(PredictionRepository repository, MatchRepository matchRepository) {
        this.repository = repository;
        this.matchRepository = matchRepository;
    }

    @Override
    public Object handle(PlacePrediction command) {
        if (MATCH_BOUND_TYPES.contains(command.type()) && command.targetId() != null) {
            Optional<Match> maybeMatch = matchRepository.findBy(command.targetId());
            if (maybeMatch.isPresent()) {
                Match match = maybeMatch.get();
                if (match.kickoffAt() != null && match.kickoffAt().isBefore(LocalDateTime.now())) {
                    throw new IllegalStateException("Predictions are locked after kickoff.");
                }
            }
        }

        Optional<Prediction> existing = repository.findByUserLeagueTypeTarget(
            command.userId(), command.leagueId(), command.type(), command.targetId()
        );
        if (existing.isPresent()) {
            Prediction prediction = existing.get();
            prediction.updatePayload(new UpdatePrediction(prediction.id(), command.payloadJson(), command.isJoker()));
            repository.save(prediction);
            return prediction.id();
        }
        Prediction prediction = new Prediction(command);
        repository.save(prediction);
        return prediction.id();
    }
}
