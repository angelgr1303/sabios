package app.sabios.core.prediction.application;

/**
 * Read-port: whether a league's season is already over (league archived to
 * view-only). Mirror of {@link LeagueCompetition}'s style — the League/Match
 * aggregates live in other bounded contexts, this port keeps the prediction
 * logic free of a compile-time edge.
 *
 * <p><b>SAFETY — fail open (not finished):</b> implementations MUST return
 * {@code false} when the league is missing or the fixture data is incomplete,
 * so a data hiccup can never freeze a live league.</p>
 */
public interface LeagueSeasonFinished {

    /** True when the league's bound season has no playable fixtures left. */
    boolean finished(String leagueId);
}
