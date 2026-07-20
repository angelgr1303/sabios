package app.sabios.core.tournament.infrastructure.domain.model.player;

import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStat;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStatRepository;
import app.sabios.shared.ddd.HibernateRepository;
import jakarta.persistence.NoResultException;
import jakarta.persistence.TypedQuery;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class PlayerCompetitionStatHibernateRepository
        extends HibernateRepository<PlayerCompetitionStat>
        implements PlayerCompetitionStatRepository {

    public PlayerCompetitionStatHibernateRepository() {
        super(PlayerCompetitionStat.class);
    }

    @Override
    public Optional<PlayerCompetitionStat> findByPlayerAndCompetitionAndSeason(
            String playerId, String competitionCode, Integer seasonId) {
        String q = "SELECT s FROM PlayerCompetitionStat s"
            + " WHERE s.playerId = :playerId AND s.competitionCode = :code"
            + (seasonId != null ? " AND s.seasonId = :season" : " AND s.seasonId IS NULL");
        try {
            TypedQuery<PlayerCompetitionStat> query = em.createQuery(q, PlayerCompetitionStat.class)
                .setParameter("playerId", playerId)
                .setParameter("code", competitionCode);
            if (seasonId != null) {
                query.setParameter("season", seasonId);
            }
            return Optional.of(query.setMaxResults(1).getSingleResult());
        } catch (NoResultException e) {
            return Optional.empty();
        }
    }

    @Override
    public List<PlayerCompetitionStat> topScorers(String competitionCode, Integer seasonId, int limit) {
        return ranked(competitionCode, seasonId, limit,
            "ORDER BY s.goals DESC, s.assists DESC, s.playerId ASC");
    }

    @Override
    public List<PlayerCompetitionStat> topAssisters(String competitionCode, Integer seasonId, int limit) {
        return ranked(competitionCode, seasonId, limit,
            "ORDER BY s.assists DESC, s.goals DESC, s.playerId ASC");
    }

    private List<PlayerCompetitionStat> ranked(String competitionCode, Integer seasonId, int limit, String orderBy) {
        // Season filter keeps null-season rows: only one season per competition is
        // ever actively synced, so a row stored before the fixture feed delivered
        // season ids can only belong to the current one (see the repository port).
        String q = "SELECT s FROM PlayerCompetitionStat s WHERE s.competitionCode = :code"
            + (seasonId != null ? " AND (s.seasonId = :season OR s.seasonId IS NULL)" : "")
            + " " + orderBy;
        TypedQuery<PlayerCompetitionStat> query = em.createQuery(q, PlayerCompetitionStat.class)
            .setParameter("code", competitionCode);
        if (seasonId != null) {
            query.setParameter("season", seasonId);
        }
        return query.setMaxResults(limit).getResultList();
    }
}
