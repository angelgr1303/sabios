package app.sabios.core.prediction.application.scoring;

/**
 * Read-port resolving a club competition's season outcomes — the counterpart
 * of {@link TournamentResultProvider} for LaLiga/Champions leagues. The adapter
 * lives in {@code prediction.infrastructure} and derives everything from the
 * tournament read-models (matches + competition-scoped player stats), keeping
 * the scoring application free of a compile-time edge into that context.
 */
public interface ClubSeasonResultProvider {

    /**
     * Season outcomes for {@code (competitionCode, seasonId)}. A {@code null}
     * {@code seasonId} spans every fixture of the competition (legacy leagues
     * bound before the feed delivered season ids — mirrors
     * {@code LeagueSeasonState}). Unresolvable outcomes come back {@code null}.
     */
    ClubSeasonResult resolve(String competitionCode, Integer seasonId);
}
