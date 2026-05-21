package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.MarkJokerOnPrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainException;
import org.springframework.stereotype.Component;

/**
 * Sets the joker flag on a single prediction.
 *
 * <p><strong>TODO(merge):</strong> the entitlement (Liga PRO) check is not
 * wired here because the entitlement bounded context is built by a different
 * agent. The leader is expected to add a guard that rejects the command if
 * the league is not on the PRO tier.
 */
@Component
public class MarkJokerOnPredictionHandler implements CommandHandler<MarkJokerOnPrediction> {

    private final PredictionRepository repository;

    public MarkJokerOnPredictionHandler(PredictionRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(MarkJokerOnPrediction command) {
        Prediction prediction = repository.find(command.predictionId());
        if (!prediction.userId().equals(command.userId()) || !prediction.leagueId().equals(command.leagueId())) {
            throw new JokerNotOwnedException(command.predictionId());
        }
        prediction.markJoker();
        repository.save(prediction);
        return null;
    }

    public static final class JokerNotOwnedException extends DomainException {
        public JokerNotOwnedException(String predictionId) {
            super("PREDICTION_NOT_OWNED",
                "Prediction is not owned by the requesting user or league: " + predictionId);
        }
    }
}
