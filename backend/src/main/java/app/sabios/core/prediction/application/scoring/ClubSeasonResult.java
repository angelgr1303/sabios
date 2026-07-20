package app.sabios.core.prediction.application.scoring;

import java.util.List;
import java.util.Set;

/**
 * Immutable snapshot of a club competition's season outcomes for one
 * {@code (competitionCode, seasonId)}, used to score the season-long globals
 * of every league bound to that season.
 *
 * <p>Same contract as {@link ResolvedTournamentResult}: every field is
 * nullable, and {@code null} means "not resolvable yet" — the corresponding
 * prediction type is skipped (left unscored) rather than scored as a miss.
 *
 * <p>How fields are filled depends on the competition format:
 * <ul>
 *   <li><b>league</b> (LaLiga): positional fields sliced from the final
 *       standings, only once every fixture of the season is done.</li>
 *   <li><b>league_ko</b> (Champions): winner / runner-up / final score come
 *       from the final fixture, semifinalists from the semi fixtures, and
 *       {@code table} is the league-phase table once the league phase is
 *       complete. Europa / Conference / relegation / third stay {@code null}
 *       (a continental cup has none).</li>
 * </ul>
 */
public record ClubSeasonResult(
    // --- Final-table positions (league) / cup outcomes (league_ko) -------------
    String winnerTeamId,          // champion: 1º of the table, or the final's winner
    String runnerUpTeamId,        // 2º of the table, or the final's loser
    String thirdTeamId,           // 3º of the table (league only)
    Set<String> europaTeamIds,    // Europa League qualifiers (league only)
    Set<String> conferenceTeamIds,// Conference League qualifier(s) (league only)
    Set<String> relegationTeamIds,// relegated teams (league only)
    List<String> table,           // full ordered standings, 1st → last
    // --- Cup-shaped outcomes (league_ko) ---------------------------------------
    Set<String> semifinalists,    // the (up to four) semi-final teams
    Integer finalHomeGoals,       // final's home goals
    Integer finalAwayGoals,       // final's away goals
    // --- Competition-scoped player stats ---------------------------------------
    String topScorerPlayerId,     // Pichichi — only once the season is decided
    String topAssisterPlayerId    // top assister — only once the season is decided
) {

    /** An all-null result: nothing resolvable yet. */
    public static ClubSeasonResult empty() {
        return new ClubSeasonResult(null, null, null, null, null, null, null, null, null, null, null, null);
    }
}
