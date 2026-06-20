package app.sabios.core.tournament.infrastructure.domain.model.team;

import app.sabios.core.tournament.application.query.TeamView;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.HibernateRepository;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import jakarta.persistence.NoResultException;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class TeamHibernateRepository extends HibernateRepository<Team> implements TeamRepository {

    public TeamHibernateRepository() {
        super(Team.class);
    }

    @Override
    public Optional<Team> findByExternalId(Integer externalId) {
        try {
            Team t = em.createQuery(
                    "SELECT t FROM Team t WHERE t.externalId = :externalId",
                    Team.class)
                .setParameter("externalId", externalId)
                .setMaxResults(1)
                .getSingleResult();
            return Optional.of(t);
        } catch (NoResultException e) {
            return Optional.empty();
        }
    }

    @Override
    public Optional<Team> findByCode(String code) {
        try {
            Team t = em.createQuery(
                    "SELECT t FROM Team t WHERE t.code = :code",
                    Team.class)
                .setParameter("code", code)
                .setMaxResults(1)
                .getSingleResult();
            return Optional.of(t);
        } catch (NoResultException e) {
            return Optional.empty();
        }
    }

    @Override
    public List<Team> findByGroup(String groupKey) {
        return em.createQuery(
                "SELECT t FROM Team t WHERE t.groupKey = :groupKey ORDER BY t.name ASC",
                Team.class)
            .setParameter("groupKey", groupKey)
            .getResultList();
    }

    @Cacheable(cacheNames = CacheConfig.PUBLIC_TEAMS, key = "'all'")
    public List<TeamView> allAsView() {
        // Join the tournament so each team carries its competitionCode (WC/PD/CL)
        // → the client scopes pickers to the league's competition.
        return hql(
            "SELECT new app.sabios.core.tournament.application.query.TeamView(" +
                "t.id, t.externalId, t.code, t.name, t.crestUrl, t.groupKey, t.tournamentId, tn.competitionCode)" +
                " FROM Team t, Tournament tn WHERE tn.id = t.tournamentId" +
                " ORDER BY t.groupKey ASC, t.name ASC",
            TeamView.class
        );
    }

    @Cacheable(cacheNames = CacheConfig.PUBLIC_TEAMS, key = "'group:' + #groupKey")
    public List<TeamView> findByGroupAsView(String groupKey) {
        return em.createQuery(
                "SELECT new app.sabios.core.tournament.application.query.TeamView(" +
                    "t.id, t.externalId, t.code, t.name, t.crestUrl, t.groupKey, t.tournamentId)" +
                    " FROM Team t WHERE t.groupKey = :groupKey ORDER BY t.name ASC",
                TeamView.class)
            .setParameter("groupKey", groupKey)
            .getResultList();
    }

    @Cacheable(cacheNames = CacheConfig.PUBLIC_TEAMS, key = "'id:' + #id")
    public TeamView findAsView(String id) {
        return new TeamView(find(id));
    }
}
