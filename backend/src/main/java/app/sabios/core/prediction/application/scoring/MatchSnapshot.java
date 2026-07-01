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
    java.util.List<String> assisterPlayerIds
) {
    /** Backwards-compatible constructor for contexts that don't supply cards/motm/scorers/assisters. */
    public MatchSnapshot(String matchId, int homeGoals, int awayGoals) {
        this(matchId, homeGoals, awayGoals, null, null, null, null);
    }
}
