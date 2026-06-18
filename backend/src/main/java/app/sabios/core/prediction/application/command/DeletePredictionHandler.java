package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.DeletePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Optional;

/**
 * Deletes the caller's prediction in the {@code (userId, leagueId, type, targetId)}
 * slot. Idempotent. Match-bound predictions cannot be deleted after kickoff (so a
 * stale add-on can't be dropped once it would otherwise lock), mirroring the
 * lock rule in {@link PlacePredictionHandler}.
 */
@Component
public class DeletePredictionHandler implements CommandHandler<DeletePrediction> {

    private final PredictionRepository repository;
    private final MatchRepository matchRepository;

    public DeletePredictionHandler(PredictionRepository repository, MatchRepository matchRepository) {
        this.repository = repository;
        this.matchRepository = matchRepository;
    }

    @Override
    public Object handle(DeletePrediction command) {
        Optional<Prediction> existing = repository.findByUserLeagueTypeTarget(
            command.userId(), command.leagueId(), command.type(), command.targetId()
        );
        if (existing.isEmpty()) {
            return null; // nothing to delete
        }
        if (command.targetId() != null) {
            Optional<Match> maybeMatch = matchRepository.findBy(command.targetId());
            if (maybeMatch.isPresent()) {
                Match match = maybeMatch.get();
                if (match.kickoffAt() != null && match.kickoffAt().isBefore(LocalDateTime.now())) {
                    throw new IllegalStateException("Predictions are locked after kickoff.");
                }
            }
        }
        repository.remove(existing.get());
        return null;
    }
}
