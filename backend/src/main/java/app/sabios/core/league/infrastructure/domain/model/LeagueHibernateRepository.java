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
                "  l.ownerUserId, l.crestEmoji, l.bannerColor, l.motto, l.inviteCode" +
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

    public LeagueSummaryView findSummary(String leagueId) {
        return em.createQuery(
                "SELECT new app.sabios.core.league.application.query.LeagueSummaryView(" +
                "  l.id, l.name, l.tier.value, " +
                "  (SELECT COUNT(m.id) FROM Membership m " +
                "     WHERE m.leagueId = l.id AND m.status.value = :active), " +
                "  l.ownerUserId, l.crestEmoji, l.bannerColor, l.motto, l.inviteCode" +
                ") " +
                "FROM League l WHERE l.id = :id",
                LeagueSummaryView.class)
            .setParameter("id", leagueId)
            .setParameter("active", MembershipStatus.ACTIVE)
            .getSingleResult();
    }
}
