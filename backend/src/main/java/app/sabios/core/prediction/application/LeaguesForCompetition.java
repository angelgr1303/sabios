package app.sabios.core.prediction.application;

import java.util.List;

/**
 * Read-port: which leagues are bound to a competition code. Keeps the prediction
 * application free of a direct compile-time edge into the league context (the
 * adapter lives in {@code prediction.infrastructure}, like
 * {@link LeagueCompetition}).
 *
 * <p>Used by the admin season-prediction resolution to fan a single
 * {@code (type, targetId)} answer out to every league of the competition.</p>
 */
public interface LeaguesForCompetition {

    /** League ids bound to {@code competitionCode}. Empty when none / unknown. */
    List<String> leagueIdsFor(String competitionCode);

    /**
     * League ids bound to {@code competitionCode} together with each league's
     * bound season id ({@code null} for legacy leagues bound before the feed
     * delivered season ids). Used by the club season resolution so every league
     * is scored against the truth of ITS OWN season, never a neighbour's.
     */
    List<LeagueBinding> leaguesFor(String competitionCode);

    /** A league id + the season it is bound to ({@code seasonId} nullable). */
    record LeagueBinding(String leagueId, Integer seasonId) {
    }
}
