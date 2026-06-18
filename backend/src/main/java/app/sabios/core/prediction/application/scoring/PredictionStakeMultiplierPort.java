package app.sabios.core.prediction.application.scoring;

/**
 * Cross-BC port: tells the scoring engine whether a per-match prop prediction
 * has a stake multiplier applied to it (the "double-or-nada" power-up).
 *
 * <p>The prediction context <em>defines</em> this contract; the powerup context
 * provides the only real implementation (reading
 * {@code PowerUpUsageRepository} for a {@code double_or_nothing} usage APPLIED
 * to the target prediction).
 *
 * <p><b>SAFETY — fail-closed to 1:</b> any ambiguity (no bean, missing usage,
 * read error) MUST resolve to {@code 1} so a missing/broken power-up never
 * inflates points. The bonus only ever fires when the win is unambiguous: the
 * scoring engine multiplies by this value <em>only when the raw points are
 * &gt; 0</em>, so a wrong pick (0 pts) is unaffected — the coins were already
 * debited when the power-up was activated.
 *
 * <p>The bean is optional at the Spring level (see {@code ScoringService}'s
 * {@code ObjectProvider} injection) so the prediction context — and any test
 * slice — boots even when the powerup BC is absent.
 */
public interface PredictionStakeMultiplierPort {

    /** 2 if a {@code double_or_nothing} is APPLIED on this prediction; 1 otherwise. */
    int multiplierFor(String predictionId);
}
