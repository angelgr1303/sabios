package app.sabios.core.tournament.domain.model.match;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * Domain repository for {@link Match}.
 */
public interface MatchRepository {

    Match save(Match match);

    Match find(String id);

    Optional<Match> findBy(String id);

    Optional<Match> findByExternalId(Integer externalId);

    List<Match> findByStatus(MatchStatus status);

    List<Match> findByMatchday(String matchday);

    /**
     * Returns matches ordered by upcoming kickoff (earliest first), excluding
     * finished and cancelled fixtures, capped at {@code limit}.
     */
    List<Match> upcoming(int limit);

    /**
     * Returns matches that are currently live OR scheduled to kick off within
     * the supplied window, so the ingestion scheduler can prioritize them
     * during polling.
     */
    List<Match> liveOrScheduledTilNowPlus(Duration window);

    /**
     * Returns finished matches that still need admin resolution (totalCards
     * or motmPlayerId is null), ordered by kickoff descending.
     */
    List<Match> findPendingResolution();

    /**
     * Returns all finished matches, ordered by kickoff descending. Lets the
     * admin score-correct any finished match, including ones already fully
     * resolved (which {@link #findPendingResolution()} omits).
     */
    List<Match> findFinished();

    /**
     * Returns scheduled matches whose kickoff falls in the window
     * [{@code from}, {@code to}) and whose {@code kickoffNotifiedAt} is still null.
     */
    List<Match> findScheduledKickoffBetweenNotNotified(java.time.LocalDateTime from, java.time.LocalDateTime to);

    /**
     * Returns matches that have both teams assigned but whose
     * {@code predictableNotifiedAt} is still null — i.e. newly predictable fixtures.
     */
    List<Match> findNewlyPredictable();

    List<Match> all();
}
