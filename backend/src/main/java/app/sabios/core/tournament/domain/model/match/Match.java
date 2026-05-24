package app.sabios.core.tournament.domain.model.match;

import app.sabios.core.tournament.domain.command.match.FinishMatch;
import app.sabios.core.tournament.domain.command.match.PostponeMatch;
import app.sabios.core.tournament.domain.command.match.ScheduleMatch;
import app.sabios.core.tournament.domain.command.match.UpdateMatchScore;
import app.sabios.core.tournament.domain.event.match.MatchFinished;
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
        // ordered by kickoff_at. NOTE: a tournament_id column is not yet
        // modelled on Match — the spec asked for (tournamentId, kickoffAt) but
        // adding the field is out of scope; revisit when multi-tournament
        // partitioning lands.
        @Index(name = "idx_match_status_kickoff", columnList = "status,kickoff_at"),
        // idx_match_matchday — predictions segment groups matches by matchday
        // for the accordion list.
        @Index(name = "idx_match_matchday", columnList = "matchday")
    }
)
@Access(AccessType.FIELD)
public class Match extends AggregateRoot {

    @Column(name = "external_id", nullable = false, unique = true)
    private Integer externalId;

    @Column(name = "matchday", length = 20, nullable = false)
    private String matchday;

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
        this.homeGoals = command.homeGoals();
        this.awayGoals = command.awayGoals();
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
     * Admin-only resolution: sets post-match data (total cards and/or MOTM)
     * that the API provider does not supply. Only allowed on finished matches.
     */
    public void resolve(Integer totalCards, String motmPlayerId) {
        if (!this.status.isFinished()) {
            throw new IllegalStateException("Can only resolve a finished match.");
        }
        if (totalCards != null) {
            this.totalCards = totalCards;
        }
        if (motmPlayerId != null && !motmPlayerId.isBlank()) {
            this.motmPlayerId = motmPlayerId;
        }
        touch();
    }

    public void rescheduleKickoff(LocalDateTime newKickoffAt) {
        if (newKickoffAt == null || newKickoffAt.equals(this.kickoffAt)) {
            return;
        }
        this.kickoffAt = newKickoffAt;
        touch();
    }

    // --- Accessors -------------------------------------------------------------

    public Integer externalId()      { return externalId; }
    public String matchday()         { return matchday; }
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
