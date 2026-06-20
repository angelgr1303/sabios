package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.PlacePredictionByPowerUp;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.Map;
import java.util.Optional;

/**
 * Creates a brand-new prediction into a LOCKED jornada via the paid
 * {@code paid_place} power-up (repesca). The power-up handler already validated
 * the window (jornada locked, target match not kicked off) and the empty slot;
 * this only materialises the aggregate and locks it.
 *
 * <p>Idempotent: if a prediction already occupies the
 * {@code (userId, leagueId, type, targetId)} slot (a re-fired AFTER_COMMIT
 * listener), it does nothing — never overwrites an existing pick.</p>
 */
@Component
public class PlacePredictionByPowerUpHandler implements CommandHandler<PlacePredictionByPowerUp> {

    private final PredictionRepository repository;
    private final Clock clock;

    public PlacePredictionByPowerUpHandler(PredictionRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Override
    public Object handle(PlacePredictionByPowerUp command) {
        Optional<Prediction> existing = repository.findByUserLeagueTypeTarget(
            command.userId(), command.leagueId(), command.type(), command.targetId()
        );
        if (existing.isPresent()) {
            // Slot already filled (re-fire or a concurrent normal place). Don't
            // overwrite — paid-place only ever fills an EMPTY slot.
            return Map.of("id", existing.get().id(), "created", false);
        }

        // Created via the standard constructor (placed_at now, unscored), then
        // locked immediately: it lands in an already-locked jornada, so it must
        // behave like a sticky-locked pick for scoring / reveal.
        Prediction prediction = new Prediction(new PlacePrediction(
            command.id(),
            command.userId(),
            command.leagueId(),
            command.type(),
            command.targetId(),
            command.payloadJson(),
            false
        ));
        prediction.lock(clock);
        repository.save(prediction);

        return Map.of("id", prediction.id(), "created", true);
    }
}
