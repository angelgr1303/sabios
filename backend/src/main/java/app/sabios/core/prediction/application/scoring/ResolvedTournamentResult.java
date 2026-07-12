package app.sabios.core.prediction.application.scoring;

import java.util.Set;

/**
 * Immutable snapshot of the "actual" tournament outcomes used to score every
 * tournament-wide (global) prediction in one pass.
 *
 * <p>Objective outcomes ({@code winnerTeamId}, {@code finalists},
 * {@code semifinalists}, final score, top scorer / assister and the top
 * scorer's team) are <em>derived</em> from the resolved {@code Match} and
 * {@code Player} read-models. Jury awards ({@code mvpPlayerId},
 * {@code goldenGlovePlayerId}, {@code silverBallPlayerId},
 * {@code bestYoungPlayerId}, {@code thirdPlaceTeamId}) are admin-entered via
 * {@code TournamentAward}.
 *
 * <p>Every field is nullable: a {@code null} (or empty set) means that outcome
 * is not resolvable yet, so the corresponding prediction type is skipped
 * (left unscored) rather than scored as a miss.
 */
public record ResolvedTournamentResult(
    // --- Derived from matches --------------------------------------------------
    String winnerTeamId,          // winner of the final
    Set<String> finalists,        // the two teams that reached the final
    Set<String> semifinalists,    // the (up to four) teams that reached the semis
    Integer finalHomeGoals,       // final's home goals (regular-time / as stored)
    Integer finalAwayGoals,       // final's away goals
    // --- Derived from players --------------------------------------------------
    String topScorerPlayerId,     // Pichichi / Golden Boot
    String topScorerTeamId,       // team of the top scorer
    String topAssisterPlayerId,   // top assister
    // --- Admin-entered jury awards (TournamentAward) ---------------------------
    String mvpPlayerId,           // Balón de Oro
    String goldenGlovePlayerId,   // Guante de Oro (best goalkeeper)
    String silverBallPlayerId,    // Balón de Plata
    String bestYoungPlayerId,     // best young player
    String thirdPlaceTeamId       // third place
) {
}
