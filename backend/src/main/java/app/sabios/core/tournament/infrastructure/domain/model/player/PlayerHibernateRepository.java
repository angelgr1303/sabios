package app.sabios.core.tournament.infrastructure.domain.model.player;

import app.sabios.core.tournament.application.query.PlayerView;
import app.sabios.core.tournament.domain.model.player.Player;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import app.sabios.shared.ddd.HibernateRepository;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import jakarta.persistence.NoResultException;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class PlayerHibernateRepository extends HibernateRepository<Player> implements PlayerRepository {

    public PlayerHibernateRepository() {
        super(Player.class);
    }

    @Override
    public Optional<Player> findByExternalId(Integer externalId) {
        try {
            Player p = em.createQuery(
                    "SELECT p FROM Player p WHERE p.externalId = :externalId",
                    Player.class)
                .setParameter("externalId", externalId)
                .setMaxResults(1)
                .getSingleResult();
            return Optional.of(p);
        } catch (NoResultException e) {
            return Optional.empty();
        }
    }

    // findByTeam returns only ACTIVE (currently-squadded) players: it feeds the
    // public squad lists, the MVP picker, and the squad-prune snapshot. Inactive
    // (dropped-from-squad) players are resolved by id via find()/findByExternalId.
    @Override
    public List<Player> findByTeam(String teamId) {
        return em.createQuery(
                "SELECT p FROM Player p WHERE p.teamId = :teamId AND p.active = true ORDER BY p.name ASC",
                Player.class)
            .setParameter("teamId", teamId)
            .getResultList();
    }

    @Override
    public List<Player> topScorers(int limit) {
        return em.createQuery(
                "SELECT p FROM Player p WHERE p.active = true ORDER BY p.tournamentGoals DESC, p.tournamentAssists DESC, p.name ASC",
                Player.class)
            .setMaxResults(limit)
            .getResultList();
    }

    @Override
    public List<Player> topAssisters(int limit) {
        return em.createQuery(
                "SELECT p FROM Player p WHERE p.active = true ORDER BY p.tournamentAssists DESC, p.tournamentGoals DESC, p.name ASC",
                Player.class)
            .setMaxResults(limit)
            .getResultList();
    }

    @Cacheable(cacheNames = CacheConfig.PUBLIC_PLAYERS, key = "'team:' + #teamId")
    public List<PlayerView> findByTeamAsView(String teamId) {
        return em.createQuery(
                "SELECT new app.sabios.core.tournament.application.query.PlayerView(" +
                    "p.id, p.externalId, p.name, p.position, p.teamId, p.tournamentGoals, p.tournamentAssists)" +
                    " FROM Player p WHERE p.teamId = :teamId AND p.active = true ORDER BY p.name ASC",
                PlayerView.class)
            .setParameter("teamId", teamId)
            .getResultList();
    }

    @Cacheable(cacheNames = CacheConfig.PUBLIC_PLAYERS, key = "'all'")
    public List<PlayerView> allAsView() {
        // Join team → tournament so each player carries its competitionCode (WC/PD/CL)
        // → the client scopes player pickers to the league's competition.
        return hql(
            "SELECT new app.sabios.core.tournament.application.query.PlayerView(" +
                "p.id, p.externalId, p.name, p.position, p.teamId, p.tournamentGoals, p.tournamentAssists, tn.competitionCode)" +
                " FROM Player p, Team t, Tournament tn" +
                " WHERE t.id = p.teamId AND tn.id = t.tournamentId AND p.active = true" +
                " ORDER BY p.name ASC",
            PlayerView.class
        );
    }
}
