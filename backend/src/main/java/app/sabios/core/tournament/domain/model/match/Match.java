package app.sabios.core.tournament.domain.model.match;

import app.sabios.core.tournament.domain.command.match.FinishMatch;
import app.sabios.core.tournament.domain.command.match.PostponeMatch;
import app.sabios.core.tournament.domain.command.match.ResolveMatchData;
import app.sabios.core.tournament.domain.command.match.ScheduleMatch;
import app.sabios.core.tournament.domain.command.match.UpdateMatchScore;
import app.sabios.core.tournament.domain.event.match.MatchFinished;
import app.sabios.core.tournament.domain.event.match.MatchResolved;
import app.sabios.core.tournament.domain.event.match.MatchKickedOff;
import app.sabios.core.tournament.domain.event.match.MatchPostponed;
import app.sabios.core.tournament.domain.event.match.MatchScheduled;
import app.sabios.core.tournament.domain.event.match.MatchScoreUpdated;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

/**
 * Aggregate representing a single fixture.
 *
 * <p>State transitions are driven by the ingestion handlers in response to
 * football-data.org changes:
 * <ul>
 *   <li>{@code scheduled → live} via {@link #kickOff(UpdateMatchScore)}.</li>
 *   <li>{@code live → finished} via {@link #finish(FinishMatch)}.</li>
 *   <li>Any non-terminal status → {@code postponed} via {@link #postpone(PostponeMatch)}.</li>
 * </ul>
 */
@Entity
@Table(
    name = "match_",
    indexes = {
        // idx_match_kickoff_at — used by upcoming-fixtures and lock-time
        // scheduler queries that ORDER BY kickoff_at.
        @Index(name = "idx_match_kickoff_at", columnList = "kickoff_at"),
        // idx_match_status — list-by-status (live / finished feeds).
        @Index(name = "idx_match_status", columnList = "status"),
        // idx_match_status_kickoff — "now / next" feeds: live-then-upcoming
        // ordered by kickoff_at.
        @Index(name = "idx_match_status_kickoff", columnList = "status,kickoff_at"),
        // idx_match_matchday — predictions segment groups matches by matchday
        // for the accordion list.
        @Index(name = "idx_match_matchday", columnList = "matchday"),
        // idx_match_comp_matchday — per-competition matchday/jornada feed +
        // the matchday-lock gate (first kickoff of a competition's matchday).
        @Index(name = "idx_match_comp_matchday", columnList = "competition_code,matchday"),
        // idx_match_comp_status_kickoff — per-competition "now / next" feeds.
        @Index(name = "idx_match_comp_status_kickoff", columnList = "competition_code,status,kickoff_at")
    }
)
@Access(AccessType.FIELD)
public class Match extends AggregateRoot {

    /** {@link #resultDuration} values — mirror football-data's score.duration. */
    public static final String DURATION_REGULAR          = "regular";
    public static final String DURATION_EXTRA_TIME       = "extra_time";
    public static final String DURATION_PENALTY_SHOOTOUT = "penalty_shootout";

    @Column(name = "external_id", nullable = false, unique = true)
    private Integer externalId;

    @Column(name = "matchday", length = 20, nullable = false)
    private String matchday;

    /**
     * Upstream competition this fixture belongs to (WC, PD, CL). Scopes matches
     * per competition so leagues bound to different competitions don't bleed.
     * Defaults to {@code 'WC'} so every existing row survives hbm2ddl=update as a
     * World Cup fixture, preserving legacy behaviour.
     */
    @Column(name = "competition_code", length = 16, nullable = false,
        columnDefinition = "varchar(16) default 'WC'")
    private String competitionCode;

    @Embedded
    private MatchStage stage;

    @Column(name = "home_team_id", length = 36, nullable = false)
    private String homeTeamId;

    @Column(name = "away_team_id", length = 36, nullable = false)
    private String awayTeamId;

    @Column(name = "home_goals")
    private Integer homeGoals;

    @Column(name = "away_goals")
    private Integer awayGoals;

    @Column(name = "kickoff_at", nullable = false)
    private LocalDateTime kickoffAt;

    @Embedded
    private MatchStatus status;

    @Column(name = "winner_team_id", length = 36)
    private String winnerTeamId;

    @Column(name = "total_cards")
    private Integer totalCards;

    @Column(name = "motm_player_id", length = 36)
    private String motmPlayerId;

    /**
     * Comma-separated player ids who scored in this match (admin-resolved,
     * since the football-data free tier does not expose per-match scorers).
     * Multiplicity is meaningful: a player listed N times scored N goals
     * (a brace/hat-trick). {@code null} = not resolved yet; an empty string =
     * resolved with no scorers (e.g. a 0-0). Backs the {@code match_scorer}
     * prediction scoring, which awards points per goal.
     */
    @Column(name = "scorer_player_ids", length = 2000)
    private String scorerPlayerIds;

    /**
     * Comma-separated player ids who provided an assist in this match
     * (admin-resolved, sibling of {@link #scorerPlayerIds}). Multiplicity is
     * meaningful: a player listed N times gave N assists. {@code null} = not
     * resolved yet; an empty string = resolved with no assisters. Backs the
     * {@code match_assister} prediction scoring, which awards points per assist.
     */
    @Column(name = "assister_player_ids", length = 2000)
    private String assisterPlayerIds;

    /**
     * How a knockout fixture was settled: {@link #DURATION_REGULAR},
     * {@link #DURATION_EXTRA_TIME} or {@link #DURATION_PENALTY_SHOOTOUT}.
     * {@code null} until the match finishes (and only ever set for knockouts —
     * group games stay {@code null}). Sourced from the football-data
     * {@code score.duration} field, which the free tier exposes. Backs the
     * {@code match_extra_time} / {@code match_penalty_shootout} predictions.
     */
    @Column(name = "result_duration", length = 20)
    private String resultDuration;

    /** football-data season id. Jornada keys (MD1..MD38, R32..) repeat every
     *  season within a competition; the per-jornada lock scopes by this so last
     *  season's MD1 can never lock this season's MD1. {@code null} = legacy row. */
    @Column(name = "season_id")
    private Integer seasonId;

    @Column(name = "kickoff_notified_at")
    private LocalDateTime kickoffNotifiedAt;

    @Column(name = "predictable_notified_at")
    private LocalDateTime predictableNotifiedAt;

    protected Match() {
        // Hibernate requires a no-arg ctor.
    }

    public Match(ScheduleMatch command) {
        super(command.id());
        this.externalId = command.externalId();
        this.matchday = command.matchday();
        this.competitionCode = command.competitionCode() != null ? command.competitionCode() : "WC";
        this.seasonId = command.seasonId();
        this.stage = MatchStage.of(command.stage());
        this.homeTeamId = command.homeTeamId();
        this.awayTeamId = command.awayTeamId();
        this.kickoffAt = command.kickoffAt();
        this.status = MatchStatus.scheduled();

        DomainEventPublisher.publish(new MatchScheduled(command));
    }

    /**
     * Move the match to {@code live} and emit {@link MatchKickedOff}.
     *
     * <p>If the upstream status payload also carries a partial score it is
     * applied here. Subsequent live score updates should go through
     * {@link #updateScore(UpdateMatchScore)} which emits
     * {@link MatchScoreUpdated} instead.
     */
    public void kickOff(UpdateMatchScore command) {
        if (this.status.isFinished()) {
            throw new IllegalStateException("Cannot reopen a finished match.");
        }
        this.status = MatchStatus.live();
        this.homeGoals = command.homeGoals();
        this.awayGoals = command.awayGoals();
        touch();

        DomainEventPublisher.publish(new MatchKickedOff(command));
    }

    public void updateScore(UpdateMatchScore command) {
        if (this.status.isFinished()) {
            throw new IllegalStateException("Cannot update a finished match.");
        }
        this.homeGoals = command.homeGoals();
        this.awayGoals = command.awayGoals();
        if (command.status() != null) {
            this.status = MatchStatus.of(command.status());
        }
        touch();

        DomainEventPublisher.publish(new MatchScoreUpdated(command));
    }

    public void finish(FinishMatch command) {
        if (this.status.isFinished()) {
            return;
        }
        // For knockout fixtures these are the 90-minute (regular-time) goals; the
        // overall winner — who may have advanced in extra time or on penalties —
        // is carried separately in winnerTeamId. duration records how the tie was
        // settled and backs the prórroga / penaltis predictions.
        this.homeGoals = command.homeGoals();
        this.awayGoals = command.awayGoals();
        this.resultDuration = command.duration();
        this.status = MatchStatus.finished();
        if (this.stage.isKnockout()) {
            if (command.winnerTeamId() == null || command.winnerTeamId().isBlank()) {
                throw new IllegalStateException("Knockout match must have a winner.");
            }
            this.winnerTeamId = command.winnerTeamId();
        } else {
            this.winnerTeamId = command.winnerTeamId();
        }
        touch();

        DomainEventPublisher.publish(new MatchFinished(command));
    }

    /**
     * Admin-only correction of a finished match's final score.
     *
     * <p>Built for the case where a match reached {@code finished} with a
     * missing or wrong score (upstream reported FINISHED before populating the
     * goals). Normal ingestion never re-sets the score once finished, so this is
     * the only way to set it. Only allowed on already-finished matches.
     *
     * <p>The {@code homeGoals}/{@code awayGoals} are the 90-minute result. For
     * knockout stages, if that score already has a winner the tie is settled in
     * regular time; if it is level the admin must say who advanced
     * ({@code winnerTeamId}) and how ({@code duration} = {@link #DURATION_EXTRA_TIME}
     * or {@link #DURATION_PENALTY_SHOOTOUT}), which backs the prórroga / penaltis
     * predictions. For group stages the winner stays {@code null} and duration is
     * not tracked.
     *
     * <p>Re-emits {@link MatchFinished} on purpose so the full finish pipeline
     * runs again: predictions are re-scored (now succeeds because goals are
     * non-null; {@code Prediction.markScored} updates when the awarded points
     * change), the leaderboard is re-snapshotted (idempotent upsert) and leagues
     * receive a corrected push. Re-running these listeners is the intended
     * behaviour of this correction tool.
     */
    public void correctScore(Integer homeGoals, Integer awayGoals, String winnerTeamId, String duration) {
        if (!this.status.isFinished()) {
            throw new IllegalStateException("Can only correct the score of a finished match.");
        }
        if (homeGoals == null || awayGoals == null || homeGoals < 0 || awayGoals < 0) {
            throw new IllegalStateException("Corrected score must have non-null, non-negative goals.");
        }

        String resolvedWinner;
        String resolvedDuration;
        if (this.stage.isKnockout()) {
            if (homeGoals > awayGoals) {
                resolvedWinner = this.homeTeamId;
                resolvedDuration = DURATION_REGULAR;
            } else if (awayGoals > homeGoals) {
                resolvedWinner = this.awayTeamId;
                resolvedDuration = DURATION_REGULAR;
            } else {
                // 90-minute draw: the tie was decided in extra time or on
                // penalties. Both who advanced and how are required, since the
                // prórroga / penaltis predictions score off the duration.
                if (winnerTeamId == null || winnerTeamId.isBlank()) {
                    throw new IllegalStateException("Knockout match tied on score must have a winner.");
                }
                if (!DURATION_EXTRA_TIME.equals(duration) && !DURATION_PENALTY_SHOOTOUT.equals(duration)) {
                    throw new IllegalStateException(
                        "Knockout tie must be settled in extra time or on penalties.");
                }
                resolvedWinner = winnerTeamId;
                resolvedDuration = duration;
            }
        } else {
            resolvedWinner = null;
            resolvedDuration = null;
        }

        this.homeGoals = homeGoals;
        this.awayGoals = awayGoals;
        this.winnerTeamId = resolvedWinner;
        this.resultDuration = resolvedDuration;
        touch();

        DomainEventPublisher.publish(new MatchFinished(
            new FinishMatch(this.id, homeGoals, awayGoals, resolvedWinner, resolvedDuration)
        ));
    }

    public void postpone(PostponeMatch command) {
        if (this.status.isFinished()) {
            throw new IllegalStateException("Cannot postpone a finished match.");
        }
        this.kickoffAt = command.newKickoffAt();
        this.status = MatchStatus.postponed();
        touch();

        DomainEventPublisher.publish(new MatchPostponed(command));
    }

    /**
     * Admin-only resolution: sets post-match data (total cards, MOTM and/or
     * goalscorers) that the API provider does not supply. Only allowed on
     * finished matches. Each argument is optional ({@code null} = leave as-is)
     * so the admin can fill fields incrementally.
     *
     * <p>Always emits {@link MatchResolved} so prediction scoring can (re)run
     * for the match-level PLATINUM predictions that depend on this data.
     */
    public void resolve(Integer totalCards, String motmPlayerId,
                        List<String> scorerPlayerIds, List<String> assisterPlayerIds,
                        String duration) {
        if (!this.status.isFinished()) {
            throw new IllegalStateException("Can only resolve a finished match.");
        }
        if (totalCards != null) {
            this.totalCards = totalCards;
        }
        // Admin fallback for the rare case the provider never reported a knockout's
        // score.duration: lets the host set prórroga/penaltis by hand. Normally the
        // free-tier ingestion fills this on finish, so this stays untouched.
        if (duration != null && !duration.isBlank()) {
            this.resultDuration = duration;
        }
        if (motmPlayerId != null && !motmPlayerId.isBlank()) {
            this.motmPlayerId = motmPlayerId;
        }
        if (scorerPlayerIds != null) {
            // Persist as a comma-separated list of non-blank ids, preserving
            // multiplicity: a player listed twice scored a brace, three times a
            // hat-trick. The match_scorer rule rewards each goal separately.
            this.scorerPlayerIds = joinIds(scorerPlayerIds);
        }
        if (assisterPlayerIds != null) {
            // Sibling of scorerPlayerIds: multiplicity meaningful (twice = two
            // assists). The match_assister rule rewards each assist separately.
            this.assisterPlayerIds = joinIds(assisterPlayerIds);
        }
        touch();

        DomainEventPublisher.publish(new MatchResolved(
            new ResolveMatchData(this.id, totalCards, motmPlayerId, scorerPlayerIds, assisterPlayerIds, duration)
        ));
    }

    private static String joinIds(List<String> ids) {
        return ids.stream()
            .filter(s -> s != null && !s.isBlank())
            .map(String::trim)
            .reduce((a, b) -> a + "," + b)
            .orElse("");
    }

    /**
     * Backfills the football-data season id on rows created before season
     * scoping (or when upstream corrects it). Idempotent; no domain event —
     * it's reference data for the jornada lock, not a state transition.
     */
    public void assignSeason(Integer seasonId) {
        if (seasonId == null || seasonId.equals(this.seasonId)) {
            return;
        }
        this.seasonId = seasonId;
        touch();
    }

    public void rescheduleKickoff(LocalDateTime newKickoffAt) {
        if (newKickoffAt == null || newKickoffAt.equals(this.kickoffAt)) {
            return;
        }
        this.kickoffAt = newKickoffAt;
        touch();
    }

    /**
     * Reverts a postponed match to scheduled once upstream re-programs it.
     * Without this transition an aplazado quedaba POSTPONED para siempre y la
     * ingesta nunca volvía a llevarlo a LIVE/FINISHED (ni a puntuarlo).
     */
    public void backToScheduled() {
        if (!this.status.isPostponed()) {
            return;
        }
        this.status = MatchStatus.scheduled();
        touch();
    }

    // --- Accessors -------------------------------------------------------------

    public Integer externalId()      { return externalId; }
    public String matchday()         { return matchday; }
    public String competitionCode()  { return competitionCode != null ? competitionCode : "WC"; }
    public Integer seasonId() { return seasonId; }
    public MatchStage stage()        { return stage; }
    public String homeTeamId()       { return homeTeamId; }
    public String awayTeamId()       { return awayTeamId; }
    public Integer homeGoals()       { return homeGoals; }
    public Integer awayGoals()       { return awayGoals; }
    public LocalDateTime kickoffAt() { return kickoffAt; }
    public MatchStatus status()      { return status; }
    public String winnerTeamId()     { return winnerTeamId; }
    public Integer totalCards()      { return totalCards; }
    public String motmPlayerId()     { return motmPlayerId; }
    public String resultDuration()   { return resultDuration; }

    /** Raw persisted form: comma-separated scorer player ids, or {@code null}. */
    public String scorerPlayerIds()  { return scorerPlayerIds; }

    /** Parsed list of scorer player ids (empty when unset). */
    public List<String> scorerPlayerIdList() {
        return parseIdList(scorerPlayerIds);
    }

    /** Raw persisted form: comma-separated assister player ids, or {@code null}. */
    public String assisterPlayerIds()  { return assisterPlayerIds; }

    /** Parsed list of assister player ids (empty when unset). */
    public List<String> assisterPlayerIdList() {
        return parseIdList(assisterPlayerIds);
    }

    private static List<String> parseIdList(String csv) {
        if (csv == null || csv.isBlank()) {
            return List.of();
        }
        return Arrays.stream(csv.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toList();
    }
    public LocalDateTime kickoffNotifiedAt()      { return kickoffNotifiedAt; }
    public LocalDateTime predictableNotifiedAt()  { return predictableNotifiedAt; }

    public void markKickoffNotified() {
        this.kickoffNotifiedAt = LocalDateTime.now();
        touch();
    }

    public void markPredictableNotified() {
        this.predictableNotifiedAt = LocalDateTime.now();
        touch();
    }
}
