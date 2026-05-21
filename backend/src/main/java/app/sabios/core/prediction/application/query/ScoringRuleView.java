package app.sabios.core.prediction.application.query;

/**
 * Read projection for a single scoring rule row, optionally with a
 * description suitable for display in the UI.
 */
public record ScoringRuleView(
    String ruleKey,
    int points,
    /**
     * Whether this value comes from the global default ({@code false}) or
     * a per-league override ({@code true}).
     */
    boolean overridden,
    /** Human-readable label and explanation in Spanish. */
    String label,
    String description
) {

    public ScoringRuleView withOverride(int newPoints) {
        return new ScoringRuleView(ruleKey, newPoints, true, label, description);
    }
}
