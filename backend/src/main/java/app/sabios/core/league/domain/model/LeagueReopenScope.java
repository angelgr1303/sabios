package app.sabios.core.league.domain.model;

/**
 * String constants for the two reopen scopes a league owner may toggle.
 *
 * <p>Not a Java enum (skeleton rule): value objects and domain constants are
 * plain {@code String}s so they round-trip through the wire and the DB without
 * an enum mapping. Both consumers — the prediction context and the frontend —
 * compare against these literals.</p>
 */
public final class LeagueReopenScope {

    /** Re-open the tournament-wide (global) predictions: winner, top scorer, etc. */
    public static final String GLOBALS = "globals";

    /** Re-open the per-group match predictions. */
    public static final String GROUPS = "groups";

    private LeagueReopenScope() {
    }
}
