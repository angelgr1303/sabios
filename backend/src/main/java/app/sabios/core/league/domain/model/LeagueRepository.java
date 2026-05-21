package app.sabios.core.league.domain.model;

import java.util.List;
import java.util.Optional;

/**
 * Domain-facing repository for {@link League}.
 *
 * <p>Handlers depend only on this interface; the Hibernate implementation
 * lives in {@code core.league.infrastructure.domain.model}.</p>
 */
public interface LeagueRepository {

    League save(League league);

    void delete(League league);

    League find(String id);

    Optional<League> findBy(String id);

    Optional<League> findByInviteCode(String inviteCode);

    List<League> findByOwner(String ownerUserId);

    List<League> findAllForUser(String userId);

    List<League> all();

    // --- Admin-side count / search --------------------------------------------

    /** Total league count (admin stats). */
    long count();

    /** Count by tier ({@code free} / {@code pro} / {@code platinum}). */
    long countByTier(String tier);

    /**
     * Number of distinct users who own at least one league of a paid tier
     * (pro or platinum). Used as the "paying users" KPI.
     */
    long countDistinctOwnersWithPaidLeague();

    /** Number of leagues owned by a given user (admin Usuarios table). */
    long countByOwner(String ownerUserId);

    /** Number of active memberships for a given user (admin Usuarios table). */
    long countMembershipsForUser(String userId);
}
