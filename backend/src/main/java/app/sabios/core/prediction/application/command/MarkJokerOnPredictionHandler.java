package app.sabios.core.prediction.application.command;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.domain.command.MarkJokerOnPrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainException;
import org.springframework.stereotype.Component;

/**
 * Sets the joker flag on a single prediction.
 *
 * <p>Only PRO or PLATINUM leagues allow the joker multiplier. Free leagues
 * will be rejected with an {@link IllegalStateException}.</p>
 */
@Component
public class MarkJokerOnPredictionHandler implements CommandHandler<MarkJokerOnPrediction> {

    private final PredictionRepository repository;
    private final LeagueRepository leagueRepository;

    public MarkJokerOnPredictionHandler(PredictionRepository repository, LeagueRepository leagueRepository) {
        this.repository = repository;
        this.leagueRepository = leagueRepository;
    }

    @Override
    public Object handle(MarkJokerOnPrediction command) {
        League league = leagueRepository.find(command.leagueId());
        if (!league.tier().isPro() && !league.tier().isPlatinum()) {
            throw new IllegalStateException("Joker is only available for PRO or PLATINUM leagues.");
        }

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
