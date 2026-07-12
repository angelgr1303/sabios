package app.sabios.core.ingestion.application.command;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.command.SyncMatches;
import app.sabios.core.ingestion.domain.dto.FootballDataMatch;
import app.sabios.core.tournament.domain.command.match.FinishMatch;
import app.sabios.core.tournament.domain.command.match.PostponeMatch;
import app.sabios.core.tournament.domain.command.match.ScheduleMatch;
import app.sabios.core.tournament.domain.command.match.UpdateMatchScore;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.match.MatchStage;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Synchronizes match state with the upstream provider.
 *
 * <p>State transitions are dispatched as calls on the aggregate so each
 * mutation also emits its domain event:
 *
 * <ul>
 *   <li>Absent locally → {@link Match#Match(ScheduleMatch)} ({@code MatchScheduled})</li>
 *   <li>{@code scheduled → live} → {@link Match#kickOff} ({@code MatchKickedOff})</li>
 *   <li>{@code * → finished} → {@link Match#finish} ({@code MatchFinished})</li>
 *   <li>{@code * → postponed} → {@link Match#postpone} ({@code MatchPostponed})</li>
 *   <li>Other live updates → {@link Match#updateScore} ({@code MatchScoreUpdated})</li>
 * </ul>
 */
@Component
public class SyncMatchesHandler implements CommandHandler<SyncMatches> {

    private static final Logger log = LoggerFactory.getLogger(SyncMatchesHandler.class);

    private static final int BATCH_FLUSH_SIZE = 50;

    private final FootballDataProvider provider;
    private final MatchRepository matches;
    private final TeamRepository teams;

    @PersistenceContext
    private EntityManager em;

    public SyncMatchesHandler(FootballDataProvider provider,
                              MatchRepository matches,
                              TeamRepository teams) {
        this.provider = provider;
        this.matches = matches;
        this.teams = teams;
    }

    // Public match cache is invalidated wholesale after every sync — match
    // status updates frequently (live → finished) and the cache key space is
    // small (filtered combinations).
    @Override
    @CacheEvict(cacheNames = CacheConfig.PUBLIC_MATCHES, allEntries = true)
    public Object handle(SyncMatches command) {
        List<FootballDataMatch> upstream = provider.fetchMatches(command.competitionCode());
        int processed = 0;
        for (FootballDataMatch m : upstream) {
            applyOne(m, command.competitionCode());
            // PERF: periodically flush + clear the persistence context so the
            // 1st-level cache doesn't grow unbounded over a 60+ match WC sync.
            // batch_size=50 also kicks in on flush thanks to hibernate.jdbc.batch_size.
            // `em` is null only in unit tests that instantiate the handler
            // outside Spring — in that case we skip the optimization and rely
            // on the small fixture sizes the tests use.
            if (++processed % BATCH_FLUSH_SIZE == 0 && em != null) {
                em.flush();
                em.clear();
            }
        }
        return null;
    }

    private void applyOne(FootballDataMatch upstream, String competitionCode) {
        Optional<Team> home = teams.findByExternalId(upstream.homeTeamExternalId());
        Optional<Team> away = teams.findByExternalId(upstream.awayTeamExternalId());
        if (home.isEmpty() || away.isEmpty()) {
            log.warn("Skipping match {}: missing team mapping (home={}, away={})",
                upstream.externalId(), upstream.homeTeamExternalId(), upstream.awayTeamExternalId());
            return;
        }
        // Enrich each team's groupKey from the match payload (football-data does
        // not expose group membership on /teams, only on /matches).
        String groupKey = upstream.groupKey();
        if (groupKey != null) {
            enrichTeamGroup(home.get(), groupKey);
            enrichTeamGroup(away.get(), groupKey);
        }

        Optional<Match> existing = matches.findByExternalId(upstream.externalId());
        if (existing.isEmpty()) {
            // La columna matchday es NOT NULL: football-data a veces publica
            // fixtures nuevos sin jornada asignada (p. ej. calendario 26-27 aún
            // provisional). Insertarlos reventaba el batch entero cada tick
            // (ruido + pérdida del resto del lote). Se saltan con aviso y
            // entrarán en el tick en que upstream les asigne jornada.
            if (upstream.matchday() == null || upstream.matchday().isBlank()) {
                log.warn("Skipping match {}: upstream sent no matchday yet (will retry next sync).",
                    upstream.externalId());
                return;
            }
            String stage = upstream.stage() != null ? upstream.stage() : MatchStage.GROUP;
            Match scheduled = new Match(new ScheduleMatch(
                UUID.randomUUID().toString(),
                upstream.externalId(),
                upstream.matchday(),
                stage,
                home.get().id(),
                away.get().id(),
                upstream.kickoffAt(),
                competitionCode,
                upstream.seasonId()
            ));
            matches.save(scheduled);
            applyStatusTransition(scheduled, upstream);
            return;
        }

        Match match = existing.get();
        // Backfill/refresh the season id (rows created before season scoping).
        match.assignSeason(upstream.seasonId());
        // Keep kickoff in sync for not-yet-finished matches (no event).
        if (!match.status().isFinished() && upstream.kickoffAt() != null) {
            match.rescheduleKickoff(upstream.kickoffAt());
        }
        applyStatusTransition(match, upstream);
    }

    private void applyStatusTransition(Match match, FootballDataMatch upstream) {
        String targetStatus = upstream.status() != null ? upstream.status() : MatchStatus.SCHEDULED;
        MatchStatus current = match.status();

        if (MatchStatus.FINISHED.equals(targetStatus) && !current.isFinished()) {
            // Free-tier propagation lag: upstream can report FINISHED before
            // score.fullTime is populated. Finishing with a null score is a
            // dead end — once finished the score is never re-read, so the match
            // is stuck with no score and predictions left unscored. Defer the
            // finish; a later 5-min poll will finish it cleanly once the score
            // is present. Catches null goals for ALL stages (group included),
            // before the knockout/winner logic below.
            if (upstream.homeGoals() == null || upstream.awayGoals() == null) {
                log.warn("Deferring finish for match {}: upstream FINISHED but score not yet populated; will retry next sync.",
                    match.externalId());
                return;
            }
            String winner = resolveWinner(match, upstream);
            if (match.stage().isKnockout() && winner == null) {
                log.warn("Skipping finish for knockout match {}: tied score and no winner provided by upstream.",
                    match.externalId());
                return;
            }
            // Knockouts post the 90-minute scoreline (regularTime once the game ran
            // past 90'); group games and 90'-settled knockouts use fullTime. The
            // overall winner (who may have advanced in extra time / on penalties)
            // and the duration travel separately.
            Integer postedHome = postedGoals(match, upstream.regularHomeGoals(), upstream.homeGoals());
            Integer postedAway = postedGoals(match, upstream.regularAwayGoals(), upstream.awayGoals());
            match.finish(new FinishMatch(match.id(), postedHome, postedAway, winner, upstream.duration()));
            matches.save(match);
            return;
        }

        if (MatchStatus.POSTPONED.equals(targetStatus) && !current.isPostponed() && !current.isFinished()) {
            match.postpone(new PostponeMatch(match.id(), upstream.kickoffAt()));
            matches.save(match);
            return;
        }

        // Aplazado que upstream vuelve a programar (o pasa directo a LIVE):
        // revertimos a scheduled para que los branches normales lo retomen en
        // el siguiente tick. El kickoff nuevo ya se sincronizó arriba.
        if (current.isPostponed()
            && (MatchStatus.SCHEDULED.equals(targetStatus) || MatchStatus.LIVE.equals(targetStatus))) {
            log.info("Match {} re-scheduled after postponement (upstream status={}).",
                match.externalId(), targetStatus);
            match.backToScheduled();
            matches.save(match);
            return;
        }

        if (MatchStatus.LIVE.equals(targetStatus) && current.isScheduled()) {
            match.kickOff(new UpdateMatchScore(match.id(), upstream.homeGoals(), upstream.awayGoals(), MatchStatus.LIVE));
            matches.save(match);
            return;
        }

        if (MatchStatus.LIVE.equals(targetStatus) && current.isLive()) {
            // Score update inside a live match.
            if (scoreChanged(match, upstream)) {
                match.updateScore(new UpdateMatchScore(match.id(), upstream.homeGoals(), upstream.awayGoals(), MatchStatus.LIVE));
                matches.save(match);
            }
        }
    }

    private boolean scoreChanged(Match match, FootballDataMatch upstream) {
        return !equalsNullable(match.homeGoals(), upstream.homeGoals())
            || !equalsNullable(match.awayGoals(), upstream.awayGoals());
    }

    private void enrichTeamGroup(Team team, String groupKey) {
        if (groupKey == null || groupKey.equals(team.groupKey())) return;
        team.updateProfile(team.code(), team.name(), team.crestUrl(), groupKey);
        teams.save(team);
    }

    private boolean equalsNullable(Integer a, Integer b) {
        if (a == null && b == null) return true;
        if (a == null || b == null) return false;
        return a.equals(b);
    }

    /**
     * For knockout matches we need a winner team id. The provider's
     * {@code score.winner} hint settles ties decided in extra time or on
     * penalties (where the full-time score is level); otherwise we derive the
     * winner from the final score. Returns {@code null} for group games and for
     * knockouts still missing both a winner hint and a decisive score (deferred
     * to a later sync / admin correction).
     */
    private String resolveWinner(Match match, FootballDataMatch upstream) {
        if (!match.stage().isKnockout()) return null;
        if ("HOME_TEAM".equals(upstream.winner())) return match.homeTeamId();
        if ("AWAY_TEAM".equals(upstream.winner())) return match.awayTeamId();
        Integer home = upstream.homeGoals();
        Integer away = upstream.awayGoals();
        if (home == null || away == null) return null;
        if (home > away) return match.homeTeamId();
        if (away > home) return match.awayTeamId();
        return null; // tied with no winner hint — finalize on a later sync / admin.
    }

    /**
     * The scoreline to post for a finished match: the 90-minute (regular-time)
     * goals for a knockout that ran past 90', else the full-time goals.
     */
    private Integer postedGoals(Match match, Integer regularTime, Integer fullTime) {
        return (match.stage().isKnockout() && regularTime != null) ? regularTime : fullTime;
    }
}
