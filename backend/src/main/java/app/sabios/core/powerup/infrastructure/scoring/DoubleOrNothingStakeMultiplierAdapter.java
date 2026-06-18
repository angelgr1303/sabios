package app.sabios.core.powerup.infrastructure.scoring;

import app.sabios.core.powerup.domain.model.PowerUpUsageRepository;
import app.sabios.core.prediction.application.scoring.PredictionStakeMultiplierPort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The only implementation of {@link PredictionStakeMultiplierPort} (contract C3).
 *
 * <p>Returns {@code 2} when an APPLIED {@code double_or_nothing} power-up exists
 * on the prediction, {@code 1} otherwise. The scoring engine multiplies the prop
 * points by this value only when the raw points are &gt; 0, so a miss is
 * unaffected (the coins were already debited at activation).</p>
 *
 * <p><b>SAFETY — fail-closed to 1:</b> any read error resolves to {@code 1} so a
 * broken power-up never inflates points.</p>
 */
@Component
public class DoubleOrNothingStakeMultiplierAdapter implements PredictionStakeMultiplierPort {

    private static final Logger log =
        LoggerFactory.getLogger(DoubleOrNothingStakeMultiplierAdapter.class);

    private final PowerUpUsageRepository usages;

    public DoubleOrNothingStakeMultiplierAdapter(PowerUpUsageRepository usages) {
        this.usages = usages;
    }

    @Override
    public int multiplierFor(String predictionId) {
        if (predictionId == null) {
            return 1;
        }
        try {
            return usages.hasAppliedDoubleOrNothing(predictionId) ? 2 : 1;
        } catch (RuntimeException e) {
            // Fail-closed: never let a broken read inflate scoring.
            log.warn("[powerup] stake multiplier read failed for prediction={} -- defaulting to 1",
                predictionId, e);
            return 1;
        }
    }
}
