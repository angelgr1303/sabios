package app.sabios.core.tournament.infrastructure.domain.model.match;

import app.sabios.core.tournament.application.query.MatchView;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import app.sabios.shared.ddd.HibernateRepository;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import jakarta.persistence.NoResultException;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class MatchHibernateRepository extends HibernateRepository<Match> implements MatchRepository {

    public MatchHibernateRepository() {
        super(Match.class);
    }

    @Override
    public Optional<Match> findByExternalId(Integer externalId) {
        try {
            Match m = em.createQuery(
                    "SELECT m FROM Match m WHERE m.externalId = :externalId",
                    Match.class)
                .setParameter("externalId", externalId)
                .setMaxResults(1)
                .getSingleResult();
            return Optional.of(m);
        } catch (NoResultException e) {
            return Optional.empty();
        }
    }

    @Override
    public List<Match> findByStatus(MatchStatus status) {
        return em.createQuery(
                "SELECT m FROM Match m WHERE m.status.value = :status ORDER BY m.kickoffAt ASC",
                Match.class)
            .setParameter("status", status.value())
            .getResultList();
    }

    @Override
    public List<Match> findByMatchday(String matchday) {
        return em.createQuery(
                "SELECT m FROM Match m WHERE m.matchday = :matchday ORDER BY m.kickoffAt ASC",
                Match.class)
            .setParameter("matchday", matchday)
            .getResultList();
    }

    @Override
    public List<Match> upcoming(int limit) {
        return em.createQuery(
                "SELECT m FROM Match m" +
                    " WHERE m.status.value IN ('scheduled', 'live', 'postponed')" +
                    " ORDER BY m.kickoffAt ASC",
                Match.class)
            .setMaxResults(limit)
            .getResultList();
    }

    @Override
    public List<Match> liveOrScheduledTilNowPlus(Duration window) {
        LocalDateTime until = LocalDateTime.now().plus(window);
        return em.createQuery(
                "SELECT m FROM Match m" +
                    " WHERE m.status.value = 'live'" +
                    "    OR (m.status.value = 'scheduled' AND m.kickoffAt <= :until)" +
                    " ORDER BY m.kickoffAt ASC",
                Match.class)
            .setParameter("until", until)
            .getResultList();
    }

    @Override
    public List<Match> findPendingResolution() {
        return em.createQuery(
                "SELECT m FROM Match m" +
                    " WHERE m.status.value = 'finished'" +
                    "   AND (m.totalCards IS NULL" +
                    "        OR m.motmPlayerId IS NULL" +
                    "        OR ((m.homeGoals > 0 OR m.awayGoals > 0) AND m.scorerPlayerIds IS NULL)" +
                    "        OR ((m.homeGoals > 0 OR m.awayGoals > 0) AND m.assisterPlayerIds IS NULL))" +
                    " ORDER BY m.kickoffAt DESC",
                Match.class)
            .getResultList();
    }

    @Override
    public List<Match> findFinished() {
        return em.createQuery(
                "SELECT m FROM Match m" +
                    " WHERE m.status.value = 'finished'" +
                    " ORDER BY m.kickoffAt DESC",
                Match.class)
            .getResultList();
    }

    @Override
    public List<Match> findScheduledKickoffBetweenNotNotified(LocalDateTime from, LocalDateTime to) {
        return em.createQuery(
                "SELECT m FROM Match m" +
                    " WHERE m.status.value = 'scheduled'" +
                    "   AND m.kickoffAt >= :from" +
                    "   AND m.kickoffAt < :to" +
                    "   AND m.kickoffNotifiedAt IS NULL" +
                    " ORDER BY m.kickoffAt ASC",
                Match.class)
            .setParameter("from", from)
            .setParameter("to", to)
            .getResultList();
    }

    @Override
    public List<Match> findNewlyPredictable() {
        return em.createQuery(
                "SELECT m FROM Match m" +
                    " WHERE m.homeTeamId IS NOT NULL" +
                    "   AND m.awayTeamId IS NOT NULL" +
                    "   AND m.predictableNotifiedAt IS NULL" +
                    "   AND m.status.value = 'scheduled'" +
                    " ORDER BY m.kickoffAt ASC",
                Match.class)
            .getResultList();
    }

    @Cacheable(cacheNames = CacheConfig.PUBLIC_MATCHES, key = "'all'")
    public List<MatchView> allAsView() {
        return hql(matchViewSelect() + " ORDER BY m.kickoffAt ASC", MatchView.class);
    }

    @Cacheable(
        cacheNames = CacheConfig.PUBLIC_MATCHES,
        key = "'f:' + (#matchday ?: '') + ':' + (#status ?: '') + ':' + (#teamId ?: '')"
    )
    public List<MatchView> findFilteredAsView(String matchday, String status, String teamId) {
        StringBuilder hql = new StringBuilder(matchViewSelect()).append(" WHERE 1=1");
        if (matchday != null && !matchday.isBlank()) hql.append(" AND m.matchday = :matchday");
        if (status   != null && !status.isBlank())   hql.append(" AND m.status.value = :status");
        if (teamId   != null && !teamId.isBlank())   hql.append(" AND (m.homeTeamId = :teamId OR m.awayTeamId = :teamId)");
        hql.append(" ORDER BY m.kickoffAt ASC");

        var query = em.createQuery(hql.toString(), MatchView.class);
        if (matchday != null && !matchday.isBlank()) query.setParameter("matchday", matchday);
        if (status   != null && !status.isBlank())   query.setParameter("status", status);
        if (teamId   != null && !teamId.isBlank())   query.setParameter("teamId", teamId);
        return query.getResultList();
    }

    @Cacheable(cacheNames = CacheConfig.PUBLIC_MATCHES, key = "'id:' + #id")
    public MatchView findAsView(String id) {
        return new MatchView(find(id));
    }

    private String matchViewSelect() {
        return "SELECT new app.sabios.core.tournament.application.query.MatchView(" +
            "m.id, m.externalId, m.competitionCode, m.matchday, m.stage.value, m.homeTeamId, m.awayTeamId," +
            " m.homeGoals, m.awayGoals, m.kickoffAt, m.status.value, m.winnerTeamId, m.seasonId)" +
            " FROM Match m";
    }
}
