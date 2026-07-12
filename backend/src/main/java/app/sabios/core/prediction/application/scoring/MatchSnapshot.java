package app.sabios.core.prediction.application.scoring;

/**
 * Read-only projection of a match used by the scoring engine.
 *
 * <p>This is intentionally a prediction-owned record so the scoring service
 * does not import the tournament aggregate. A future
 * {@code MatchSnapshotProvider} (to be wired by the leader at merge time)
 * will adapt {@code tournament.Match} into this record.
 */
public record MatchSnapshot(
    String matchId,
    int homeGoals,
    int awayGoals,
    Integer totalCards,
    String motmPlayerId,
    // Scorer ids with multiplicity preserved (a player listed twice scored a
    // brace), so match_scorer can award points per goal. {@code null} until the
    // match is resolved with scorers.
    java.util.List<String> scorerPlayerIds,
    // Assister ids with multiplicity preserved (a player listed twice provided
    // two assists), so match_assister can award points per assist. {@code null}
    // until the match is resolved with assisters.
    java.util.List<String> assisterPlayerIds,
    // How a knockout tie was settled — "regular" / "extra_time" /
    // "penalty_shootout" — or {@code null} for group games / not yet reported.
    // Backs the match_extra_time and match_penalty_shootout predictions.
    String resultDuration,
    // Overall winner team id for a knockout (who advanced, incl. via extra time /
    // penalties); {@code null} for group games. Backs the extra-time / penalty
    // winner predictions.
    String winnerTeamId
) {
    /** Backwards-compatible constructor for contexts without cards/motm/scorers/assisters/duration/winner. */
    public MatchSnapshot(String matchId, int homeGoals, int awayGoals) {
        this(matchId, homeGoals, awayGoals, null, null, null, null, null, null);
    }
}
