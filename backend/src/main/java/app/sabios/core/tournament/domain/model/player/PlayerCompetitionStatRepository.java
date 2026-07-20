package app.sabios.core.tournament.domain.model.player;

import java.util.List;
import java.util.Optional;

/**
 * Domain repository for {@link PlayerCompetitionStat}.
 *
 * <p>All queries are competition-scoped by design — there is deliberately no
 * global top-scorer query here, so a resolver can never mix two competitions'
 * tallies by accident.
 */
public interface PlayerCompetitionStatRepository {

    PlayerCompetitionStat save(PlayerCompetitionStat stat);

    /**
     * The stat row for one (player, competition, season). A {@code null}
     * {@code seasonId} matches rows stored without a season (IS NULL).
     */
    Optional<PlayerCompetitionStat> findByPlayerAndCompetitionAndSeason(
        String playerId, String competitionCode, Integer seasonId);

    /**
     * Top scorers of a competition (goals desc, then assists desc), capped at
     * {@code limit}. When {@code seasonId} is non-null the query keeps that
     * season's rows plus legacy rows stored without a season id (only one
     * season per competition is ever actively synced, so a null-season row can
     * only belong to the current one); {@code null} applies no season filter.
     */
    List<PlayerCompetitionStat> topScorers(String competitionCode, Integer seasonId, int limit);

    /** Top assisters of a competition (assists desc, then goals desc). Same season semantics as {@link #topScorers}. */
    List<PlayerCompetitionStat> topAssisters(String competitionCode, Integer seasonId, int limit);

    List<PlayerCompetitionStat> all();
}
