package app.sabios.core.prediction.domain.model;

import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpdatePrediction;
import app.sabios.core.prediction.domain.event.PredictionLocked;
import app.sabios.core.prediction.domain.event.PredictionPlaced;
import app.sabios.core.prediction.domain.event.PredictionPowerUpApplied;
import app.sabios.core.prediction.domain.event.PredictionUnlocked;
import app.sabios.core.prediction.domain.event.PredictionScored;
import app.sabios.core.prediction.domain.event.PredictionUpdated;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Clock;
import java.time.LocalDateTime;

/**
 * Single polymorphic prediction aggregate.
 *
 * <p>The {@link PredictionType} value object discriminates the payload schema,
 * which is serialized JSON in {@code payload_json}. A unique constraint on
 * {@code (user_id, league_id, type, target_id)} guarantees one prediction per
 * slot — for example, one {@code match_exact} per user per match per league.
 *
 * <p>Locking is sticky: once {@code lockedAt} is non-null, payload updates
 * raise {@link PredictionLockedException}. Scoring is idempotent — re-applying
 * the same value is a no-op.
 */
@Entity
@Table(
    name = "prediction",
    uniqueConstraints = @UniqueConstraint(
        name = "ux_prediction_slot",
        columnNames = {"user_id", "league_id", "type", "target_id"}
    ),
    indexes = {
        // ix_prediction_league_type — drives `findByLeagueAndType(leagueId,type)`
        // (global predictions tab listing) without scanning the user dimension.
        @Index(name = "ix_prediction_league_type", columnList = "league_id,type"),
        // ix_prediction_match_target — covers `findByMatchIdAcrossLeagues(matchId)`
        // which fans out match-finished notifications to every league.
        @Index(name = "ix_prediction_match_target", columnList = "target_id"),
        // ix_prediction_user_league — `findByUserAndLeague(userId,leagueId)`
        // hits this when rendering "my predictions" in the league detail page.
        @Index(name = "ix_prediction_user_league", columnList = "user_id,league_id"),
        // ix_prediction_league_user_type — composite for the predict.page query
        // that filters by league + user + type when toggling segments.
        @Index(name = "ix_prediction_league_user_type", columnList = "league_id,user_id,type"),
        // ix_prediction_target_type — narrower variant of the match lookup that
        // disambiguates match_exact / match_mvp on a hot target_id range.
        @Index(name = "ix_prediction_target_type", columnList = "target_id,type"),
        // ix_prediction_league_scored — leaderboard / scoring sweep filters
        // `WHERE league_id = ? AND scored_at IS [NOT] NULL` — scored_at acts as
        // the "isScored" predicate (null = unscored).
        @Index(name = "ix_prediction_league_scored", columnList = "league_id,scored_at")
    }
)
@Access(AccessType.FIELD)
public class Prediction extends AggregateRoot {

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    @Column(name = "league_id", length = 36, nullable = false)
    private String leagueId;

    @Embedded
    private PredictionType type;

    /**
     * Nullable. For {@code match_exact} this is the matchId; for
     * {@code group_winner} the group key (A–H); for tournament-wide
     * predictions {@code null}. Stored as a placeholder ("__") for null when
     * needed to participate in the unique constraint on databases that treat
     * NULL as not-equal-to-NULL — but MySQL / H2 treat NULLs as distinct in
     * unique indexes, which is the behavior we want.
     */
    @Column(name = "target_id", length = 64)
    private String targetId;

    @Lob
    @Column(name = "payload_json", nullable = false)
    private String payloadJson;

    @Column(name = "placed_at", nullable = false)
    private LocalDateTime placedAt;

    @Column(name = "locked_at")
    private LocalDateTime lockedAt;

    @Column(name = "points_awarded", nullable = false)
    private int pointsAwarded;

    @Column(name = "scored_at")
    private LocalDateTime scoredAt;

    @Column(name = "is_joker", nullable = false)
    private boolean isJoker;

    protected Prediction() {
        // Hibernate requires a no-arg ctor.
    }

    public Prediction(PlacePrediction command) {
        super(command.id());
        this.userId = command.userId();
        this.leagueId = command.leagueId();
        this.type = PredictionType.of(command.type());
        this.targetId = command.targetId();
        this.payloadJson = command.payloadJson();
        this.placedAt = LocalDateTime.now();
        this.lockedAt = null;
        this.pointsAwarded = 0;
        this.scoredAt = null;
        this.isJoker = command.isJoker();

        DomainEventPublisher.publish(new PredictionPlaced(command));
    }

    public void updatePayload(UpdatePrediction command) {
        if (this.lockedAt != null) {
            throw new PredictionLockedException(this.id);
        }
        this.payloadJson = command.payloadJson();
        this.isJoker = command.isJoker();
        touch();

        DomainEventPublisher.publish(new PredictionUpdated(command));
    }

    /**
     * Lock the prediction. Idempotent — second call is a no-op.
     */
    public void lock(Clock clock) {
        if (this.lockedAt != null) {
            return;
        }
        this.lockedAt = LocalDateTime.now(clock);
        touch();

        DomainEventPublisher.publish(new PredictionLocked(this.id));
    }

    /**
     * Re-open a previously locked prediction so its payload becomes editable
     * again. Used only when a league owner explicitly reopens a scope. The
     * {@code lockedAt} invariant stays inside the aggregate — callers never
     * mutate the field directly. Idempotent: a second call is a no-op.
     *
     * <p>SAFETY: refuses to un-finalize an already-SCORED prediction — once
     * {@code scoredAt} is set the result is in, and a reopen must never reopen
     * it for editing.</p>
     */
    public void unlock() {
        if (this.lockedAt == null || this.scoredAt != null) {
            return;
        }
        this.lockedAt = null;
        touch();

        DomainEventPublisher.publish(new PredictionUnlocked(this.id));
    }

    /**
     * Overwrite the payload via a paid power-up (sabotage / repick). Unlike
     * {@link #updatePayload}, this is allowed EVEN WHEN LOCKED — that is the whole
     * point of the power-up: it edits a pick during the live window. It still
     * refuses to touch an already-SCORED prediction (the result is in). The
     * normal {@code updatePayload} lock guard is intentionally left unchanged.
     *
     * @param newPayloadJson the replacement payload
     * @param byUserId       who applied the override (actor of the power-up)
     */
    public void applyPowerUpOverride(String newPayloadJson, String byUserId) {
        if (this.scoredAt != null) {
            throw new PredictionLockedException(this.id);
        }
        this.payloadJson = newPayloadJson;
        touch();

        DomainEventPublisher.publish(new PredictionPowerUpApplied(this.id, byUserId));
    }

    /**
     * Apply a score. Idempotent — re-applying the same value is a no-op.
     */
    public void markScored(int points, Clock clock) {
        if (this.scoredAt != null && this.pointsAwarded == points) {
            return;
        }
        this.pointsAwarded = points;
        this.scoredAt = LocalDateTime.now(clock);
        touch();

        DomainEventPublisher.publish(new PredictionScored(this.id, this.userId, this.leagueId, points));
    }

    /**
     * Flag this prediction as the user's joker pick (×2 multiplier in scoring).
     * Caller is responsible for verifying the league entitlement and the
     * one-joker-per-matchday rule.
     */
    public void markJoker() {
        if (this.lockedAt != null) {
            throw new PredictionLockedException(this.id);
        }
        this.isJoker = true;
        touch();
    }

    public void clearJoker() {
        if (this.lockedAt != null) {
            throw new PredictionLockedException(this.id);
        }
        this.isJoker = false;
        touch();
    }

    // --- Accessors -------------------------------------------------------------

    public String userId()           { return userId; }
    public String leagueId()         { return leagueId; }
    public PredictionType type()     { return type; }
    public String targetId()         { return targetId; }
    public String payloadJson()      { return payloadJson; }
    public LocalDateTime placedAt()  { return placedAt; }
    public LocalDateTime lockedAt()  { return lockedAt; }
    public int pointsAwarded()       { return pointsAwarded; }
    public LocalDateTime scoredAt()  { return scoredAt; }
    public boolean isJoker()         { return isJoker; }
    public boolean isLocked()        { return lockedAt != null; }
    public boolean isScored()        { return scoredAt != null; }
}
