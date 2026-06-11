package app.sabios.core.prediction.application;

/**
 * Read-port the prediction context uses to learn whether a league owner has
 * explicitly re-opened a scope of predictions. The League aggregate lives in
 * another bounded context; this port keeps the prediction logic free of a
 * direct compile-time edge while still letting it read the cross-context flag.
 *
 * <p><b>SAFETY — default CLOSED:</b> implementations MUST return {@code false}
 * (i.e. "not reopened" → locked) whenever the league is missing or the flag is
 * unset. Nothing here may ever default to {@code true}; only an explicit owner
 * action that set the flag returns {@code true}.</p>
 */
public interface LeagueReopenState {

    /** True only when the league exists and its globals scope was explicitly reopened. */
    boolean globalsReopened(String leagueId);

    /** True only when the league exists and its groups scope was explicitly reopened. */
    boolean groupsReopened(String leagueId);
}
