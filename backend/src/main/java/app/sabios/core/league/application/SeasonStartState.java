package app.sabios.core.league.application;

/**
 * Read-port the league bounded context uses to ask "has this competition's
 * season already started?" without taking a hard edge on the prediction /
 * tournament contexts. The implementing adapter lives in league infrastructure
 * and delegates to the shared {@code PredictionStartGate}.
 *
 * <p>Used to gate the pre-start-only settings (the season tramos): once the
 * competition has kicked off, the split count is frozen.</p>
 *
 * <p><b>Fail-closed:</b> if the start state cannot be determined the adapter
 * returns {@code true} (treat as started), so a transient read error can never
 * silently reopen a frozen setting.</p>
 */
public interface SeasonStartState {

    /** True once any fixture of {@code competitionCode} has kicked off. */
    boolean started(String competitionCode);
}
