package app.sabios.core.league.infrastructure.domain.model;

import app.sabios.core.league.application.query.MemberView;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.league.domain.model.MembershipStatus;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Hibernate implementation of {@link MembershipRepository}.
 */
@Service
public class MembershipHibernateRepository
        extends HibernateRepository<Membership>
        implements MembershipRepository {

    public MembershipHibernateRepository() {
        super(Membership.class);
    }

    @Override
    public List<Membership> findActiveByLeague(String leagueId) {
        return em.createQuery(
                "SELECT m FROM Membership m " +
                "WHERE m.leagueId = :leagueId AND m.status.value = :active " +
                "ORDER BY m.joinedAt ASC",
                Membership.class)
            .setParameter("leagueId", leagueId)
            .setParameter("active", MembershipStatus.ACTIVE)
            .getResultList();
    }

    @Override
    public Optional<Membership> findByLeagueAndUser(String leagueId, String userId) {
        return em.createQuery(
                "SELECT m FROM Membership m " +
                "WHERE m.leagueId = :leagueId AND m.userId = :userId",
                Membership.class)
            .setParameter("leagueId", leagueId)
            .setParameter("userId", userId)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Override
    public long countActiveByLeague(String leagueId) {
        return em.createQuery(
                "SELECT COUNT(m.id) FROM Membership m " +
                "WHERE m.leagueId = :leagueId AND m.status.value = :active",
                Long.class)
            .setParameter("leagueId", leagueId)
            .setParameter("active", MembershipStatus.ACTIVE)
            .getSingleResult();
    }

    /**
     * Projection used by the league-detail endpoint. Joins User for the
     * displayName and filters out kicked / left memberships so the FE never
     * sees ghost rows after a kick action.
     */
    public List<MemberView> findMembersForLeague(String leagueId) {
        return em.createQuery(
                "SELECT new app.sabios.core.league.application.query.MemberView(" +
                "  m.userId, u.displayName, u.avatarUrl, m.role.value, m.status.value, m.joinedAt" +
                ") " +
                "FROM Membership m, app.sabios.core.user.domain.model.User u " +
                "WHERE m.leagueId = :leagueId " +
                "  AND m.status.value = :active " +
                "  AND u.id = m.userId " +
                "ORDER BY m.joinedAt ASC",
                MemberView.class)
            .setParameter("leagueId", leagueId)
            .setParameter("active", MembershipStatus.ACTIVE)
            .getResultList();
    }
}
