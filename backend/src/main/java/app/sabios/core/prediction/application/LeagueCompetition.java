package app.sabios.core.prediction.application;

/**
 * Read-port the prediction context uses to learn which competition a league is
 * bound to and how its predictions should behave. The League and Tournament
 * aggregates live in other bounded contexts; this port keeps the prediction
 * logic free of a direct compile-time edge while reading the cross-context state.
 *
 * <p><b>SAFETY — fail to WC (legacy):</b> implementations MUST behave as the
 * World Cup ({@code competitionCode="WC"}, format {@code wc_groups_ko},
 * {@code locksPerMatchday=false}) whenever the league or its tournament is
 * missing. Nothing here may infer a club competition by accident — the only path
 * to PD/CL behaviour is an existing league explicitly bound to that competition.</p>
 */
public interface LeagueCompetition {

    /** Competition code the league is bound to (WC | PD | CL). Defaults to "WC". */
    String competitionCode(String leagueId);

    /** The competition format value (see {@code CompetitionFormat}). Defaults to {@code wc_groups_ko}. */
    String format(String leagueId);

    /** True only for league/league_ko competitions (PD/CL): lock at the jornada start. */
    boolean locksPerMatchday(String leagueId);

    /** True only for the World Cup shape: group-stage predictions are available. */
    boolean hasGroupStage(String leagueId);

    /**
     * Number of season tramos the league is configured for (1 = none, 3 or 4).
     * Club-only; defaults to 1 (single full-season window) for the World Cup or
     * a missing league. Powers the per-tramo leaderboard.
     */
    int splits(String leagueId);
}
