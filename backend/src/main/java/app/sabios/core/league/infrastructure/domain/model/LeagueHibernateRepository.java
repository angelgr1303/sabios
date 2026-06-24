package app.sabios.core.league.infrastructure.domain.model;

import app.sabios.core.league.application.query.LeagueSummaryView;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.MembershipStatus;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link LeagueRepository}.
 *
 * <p>List queries that need the member count project into
 * {@link LeagueSummaryView} via an HQL constructor expression with a
 * correlated subquery — this avoids loading the {@code Membership} graph
 * for every row.</p>
 */
@Service
public class LeagueHibernateRepository
        extends HibernateRepository<League>
        implements LeagueRepository {

    public LeagueHibernateRepository() {
        super(League.class);
    }

    @Override
    public void delete(League league) {
        remove(league);
    }

    @Override
    public Optional<League> findByInviteCode(String inviteCode) {
        return em.createQuery(
                "SELECT l FROM League l WHERE l.inviteCode = :code", League.class)
            .setParameter("code", inviteCode)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Override
    public List<League> findByOwner(String ownerUserId) {
        return em.createQuery(
                "SELECT l FROM League l WHERE l.ownerUserId = :owner ORDER BY l.createdAt DESC",
                League.class)
            .setParameter("owner", ownerUserId)
            .getResultList();
    }

    @Override
    public List<League> findAllForUser(String userId) {
        return em.createQuery(
                "SELECT l FROM League l " +
                "WHERE EXISTS (" +
                "  SELECT 1 FROM Membership m " +
                "  WHERE m.leagueId = l.id " +
                "    AND m.userId = :userId " +
                "    AND m.status.value = :active" +
                ") ORDER BY l.createdAt DESC",
                League.class)
            .setParameter("userId", userId)
            .setParameter("active", MembershipStatus.ACTIVE)
            .getResultList();
    }

    public List<LeagueSummaryView> findSummariesForUser(String userId) {
        return em.createQuery(
                "SELECT new app.sabios.core.league.application.query.LeagueSummaryView(" +
                "  l.id, l.name, l.tier.value, " +
                "  (SELECT COUNT(m.id) FROM Membership m " +
                "     WHERE m.leagueId = l.id AND m.status.value = :active), " +
                "  l.ownerUserId, l.crestEmoji, l.bannerColor, l.motto, l.inviteCode, l.crestImageUrl, " +
                "  l.globalsReopened, l.groupsReopened, l.competitionCode, l.coinsEnabled, l.splits, " +
                "  l.allowedPurchases" +
                ") " +
                "FROM League l " +
                "WHERE EXISTS (" +
                "  SELECT 1 FROM Membership m2 " +
                "  WHERE m2.leagueId = l.id " +
                "    AND m2.userId = :userId " +
                "    AND m2.status.value = :active" +
                ") ORDER BY l.createdAt DESC",
                LeagueSummaryView.class)
            .setParameter("userId", userId)
            .setParameter("active", MembershipStatus.ACTIVE)
            .getResultList();
    }

    // --- Admin queries ---------------------------------------------------------

    @Override
    public long count() {
        Long n = em.createQuery("SELECT COUNT(l) FROM League l", Long.class).getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countByTier(String tier) {
        Long n = em.createQuery("SELECT COUNT(l) FROM League l WHERE l.tier.value = :tier", Long.class)
            .setParameter("tier", tier)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countByOwner(String ownerUserId) {
        Long n = em.createQuery(
                "SELECT COUNT(l) FROM League l WHERE l.ownerUserId = :owner",
                Long.class)
            .setParameter("owner", ownerUserId)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countMembershipsForUser(String userId) {
        Long n = em.createQuery(
                "SELECT COUNT(m) FROM Membership m WHERE m.userId = :userId AND m.status.value = :active",
                Long.class)
            .setParameter("userId", userId)
            .setParameter("active", MembershipStatus.ACTIVE)
            .getSingleResult();
        return n == null ? 0L : n;
    }

    @Override
    public long countDistinctOwnersWithPaidLeague() {
        Long n = em.createQuery(
                "SELECT COUNT(DISTINCT l.ownerUserId) FROM League l "
                    + "WHERE l.tier.value = :pro OR l.tier.value = :platinum",
                Long.class)
            .setParameter("pro", "pro")
            .setParameter("platinum", "platinum")
            .getSingleResult();
        return n == null ? 0L : n;
    }

    /**
     * Paginated admin list of leagues. Projects to {@link AdminLeagueView}
     * via a constructor expression; owner email is resolved with a correlated
     * subquery against {@code User} so the query stays inside JPQL even
     * though {@code league} and {@code user} have no JPA association.
     */
    public List<app.sabios.core.admin.application.query.AdminLeagueView> findAdminPage(
        String q,
        String tier,
        int page,
        int size
    ) {
        StringBuilder hql = new StringBuilder(
            "SELECT new app.sabios.core.admin.application.query.AdminLeagueView("
                + "  l.id, l.name, l.tier.value, l.ownerUserId, "
                + "  (SELECT u.email FROM User u WHERE u.id = l.ownerUserId), "
                + "  (SELECT COUNT(m.id) FROM Membership m WHERE m.leagueId = l.id AND m.status.value = :active), "
                + "  l.inviteCode, l.createdAt, l.maxMembers, l.crestEmoji, l.bannerColor, l.motto, "
                + "  l.competitionCode, l.coinsEnabled"
                + ") FROM League l "
        );
        boolean hasFilter = false;
        if (q != null && !q.isBlank()) {
            hql.append("WHERE (LOWER(l.name) LIKE :q "
                + "  OR EXISTS (SELECT 1 FROM User u WHERE u.id = l.ownerUserId AND LOWER(u.email) LIKE :q)) ");
            hasFilter = true;
        }
        if (tier != null && !tier.isBlank()) {
            hql.append(hasFilter ? "AND " : "WHERE ").append("l.tier.value = :tier ");
        }
        hql.append("ORDER BY l.createdAt DESC");

        var query = em.createQuery(hql.toString(),
            app.sabios.core.admin.application.query.AdminLeagueView.class);
        query.setParameter("active", MembershipStatus.ACTIVE);
        if (q != null && !q.isBlank()) {
            query.setParameter("q", "%" + q.toLowerCase() + "%");
        }
        if (tier != null && !tier.isBlank()) {
            query.setParameter("tier", tier);
        }
        return query
            .setFirstResult(Math.max(0, page) * Math.max(1, size))
            .setMaxResults(Math.max(1, size))
            .getResultList();
    }

    public long countAdminPage(String q, String tier) {
        StringBuilder hql = new StringBuilder("SELECT COUNT(l) FROM League l ");
        boolean hasFilter = false;
        if (q != null && !q.isBlank()) {
            hql.append("WHERE (LOWER(l.name) LIKE :q "
                + "  OR EXISTS (SELECT 1 FROM User u WHERE u.id = l.ownerUserId AND LOWER(u.email) LIKE :q)) ");
            hasFilter = true;
        }
        if (tier != null && !tier.isBlank()) {
            hql.append(hasFilter ? "AND " : "WHERE ").append("l.tier.value = :tier ");
        }
        var query = em.createQuery(hql.toString(), Long.class);
        if (q != null && !q.isBlank()) {
            query.setParameter("q", "%" + q.toLowerCase() + "%");
        }
        if (tier != null && !tier.isBlank()) {
            query.setParameter("tier", tier);
        }
        Long n = query.getSingleResult();
        return n == null ? 0L : n;
    }

    public LeagueSummaryView findSummary(String leagueId) {
        return em.createQuery(
                "SELECT new app.sabios.core.league.application.query.LeagueSummaryView(" +
                "  l.id, l.name, l.tier.value, " +
                "  (SELECT COUNT(m.id) FROM Membership m " +
                "     WHERE m.leagueId = l.id AND m.status.value = :active), " +
                "  l.ownerUserId, l.crestEmoji, l.bannerColor, l.motto, l.inviteCode, l.crestImageUrl, " +
                "  l.globalsReopened, l.groupsReopened, l.competitionCode, l.coinsEnabled, l.splits, " +
                "  l.allowedPurchases" +
                ") " +
                "FROM League l WHERE l.id = :id",
                LeagueSummaryView.class)
            .setParameter("id", leagueId)
            .setParameter("active", MembershipStatus.ACTIVE)
            .getSingleResult();
    }
}
