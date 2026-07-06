package app.sabios.core.prediction.application.scoring;

/**
 * Port that resolves the current tournament's actual outcomes into a
 * {@link ResolvedTournamentResult}, used to score every tournament-wide
 * (global) prediction.
 *
 * <p>The adapter lives in the prediction context's infrastructure and reads
 * the tournament read-models (matches, players, awards) — keeping the
 * dependency direction strict (tournament never imports prediction).
 */
public interface TournamentResultProvider {

    ResolvedTournamentResult resolve();
}
