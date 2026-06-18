package app.sabios.core.prediction.scoring;

import app.sabios.core.prediction.application.scoring.PredictionStakeMultiplierPort;
import org.springframework.beans.factory.ObjectProvider;

/**
 * Test helper: an {@link ObjectProvider} that reports the stake-multiplier bean
 * as <em>absent</em>, so {@code ScoringService} fails closed to a ×1 multiplier.
 *
 * <p>Mirrors the production stand-alone boot of the prediction context, where
 * the powerup BC (and thus the {@link PredictionStakeMultiplierPort} bean) is
 * not present.
 */
public final class TestStakeMultiplierProvider implements ObjectProvider<PredictionStakeMultiplierPort> {

    /** Returns a provider that always reports the bean as absent (×1). */
    public static ObjectProvider<PredictionStakeMultiplierPort> absent() {
        return new TestStakeMultiplierProvider();
    }

    @Override
    public PredictionStakeMultiplierPort getIfAvailable() {
        return null;
    }

    @Override
    public PredictionStakeMultiplierPort getIfUnique() {
        return null;
    }

    @Override
    public PredictionStakeMultiplierPort getObject() {
        throw new IllegalStateException("No PredictionStakeMultiplierPort bean in tests");
    }

    @Override
    public PredictionStakeMultiplierPort getObject(Object... args) {
        throw new IllegalStateException("No PredictionStakeMultiplierPort bean in tests");
    }
}
