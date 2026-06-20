package app.sabios.core.powerup.domain.model;

import app.sabios.core.powerup.domain.event.PowerUpApplied;
import app.sabios.core.powerup.domain.event.PowerUpRequested;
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
 * Records a single use of a SabiCoins power-up.
 *
 * <p>The row is the audit trail AND, for {@code shield}, the protection itself:
 * an {@code applied} shield row on {@code targetPredictionId} is what
 * {@code PowerUpUsageRepository.hasActiveShield(...)} checks. For {@code sabotage}
 * an {@code applied} row drives the "cambiado por X" reveal chip.</p>
 *
 * <p>Lifecycle: created {@code pending}, emits {@link PowerUpRequested}; the
 * AFTER_COMMIT listener debits coins then applies the effect and calls
 * {@link #markApplied()}, or {@link #markFailed()} if the debit fails. Handlers
 * mark {@link #markBlocked()} when a rule (e.g. shielded victim) refuses up front
 * — though those cases throw before the row is even persisted.</p>
 */
@Entity
@Table(
    name = "powerup_usage",
    indexes = {
        // Drives findAppliedSabotage(targetPredictionId) + hasActiveShield(...)
        @Index(name = "ix_powerup_target", columnList = "target_prediction_id"),
        // Drives the per-actor-per-matchday sabotage cap counting.
        @Index(name = "ix_powerup_actor_league", columnList = "actor_user_id,league_id")
    }
)
@Access(AccessType.FIELD)
public class PowerUpUsage extends AggregateRoot {

    @Column(name = "actor_user_id", length = 36, nullable = false)
    private String actorUserId;

    /** Nullable: the victim only exists for {@code sabotage}. */
    @Column(name = "victim_user_id", length = 36)
    private String victimUserId;

    @Column(name = "league_id", length = 36, nullable = false)
    private String leagueId;

    @Embedded
    private PowerUpType type;

    @Column(name = "target_prediction_id", length = 36, nullable = false)
    private String targetPredictionId;

    /**
     * Nullable: for {@code sabotage} we snapshot the victim's payload before
     * overwriting it (for the reveal / potential undo); null for shield/repick.
     */
    @Column(name = "original_payload_json", length = 2000)
    private String originalPayloadJson;

    /**
     * Nullable: the replacement payload the AFTER_COMMIT listener writes onto the
     * target prediction. Set for {@code sabotage} and {@code repick}; null for
     * {@code shield} (no mutation).
     */
    @Column(name = "new_payload_json", length = 2000)
    private String newPayloadJson;

    /**
     * Nullable: only {@code paid_place} (repesca) sets these. The new prediction
     * is created AFTER_COMMIT, so the listener needs the prediction TYPE and the
     * target match id to build it (the {@code targetPredictionId} field holds the
     * id of the prediction-to-create, and {@code newPayloadJson} its payload).
     */
    @Column(name = "place_type", length = 32)
    private String placeType;

    @Column(name = "place_match_id", length = 64)
    private String placeMatchId;

    @Embedded
    private PowerUpStatus status;

    @Column(name = "applied_at")
    private LocalDateTime appliedAt;

    protected PowerUpUsage() {
        // Hibernate requires a no-arg ctor.
    }

    private PowerUpUsage(String id, String actorUserId, String victimUserId, String leagueId,
                         PowerUpType type, String targetPredictionId,
                         String originalPayloadJson, String newPayloadJson) {
        this(id, actorUserId, victimUserId, leagueId, type, targetPredictionId,
            originalPayloadJson, newPayloadJson, null, null);
    }

    private PowerUpUsage(String id, String actorUserId, String victimUserId, String leagueId,
                         PowerUpType type, String targetPredictionId,
                         String originalPayloadJson, String newPayloadJson,
                         String placeType, String placeMatchId) {
        super(id);
        this.actorUserId = actorUserId;
        this.victimUserId = victimUserId;
        this.leagueId = leagueId;
        this.type = type;
        this.targetPredictionId = targetPredictionId;
        this.originalPayloadJson = originalPayloadJson;
        this.newPayloadJson = newPayloadJson;
        this.placeType = placeType;
        this.placeMatchId = placeMatchId;
        this.status = PowerUpStatus.pending();
        this.appliedAt = null;

        DomainEventPublisher.publish(new PowerUpRequested(id));
    }

    /** Factory for a sabotage usage (carries victim + original/new payloads). */
    public static PowerUpUsage sabotage(String id, String actorUserId, String victimUserId,
                                        String leagueId, String targetPredictionId,
                                        String originalPayloadJson, String newPayloadJson) {
        return new PowerUpUsage(id, actorUserId, victimUserId, leagueId,
            PowerUpType.sabotage(), targetPredictionId, originalPayloadJson, newPayloadJson);
    }

    /** Factory for a shield usage (actor protects their own prediction). */
    public static PowerUpUsage shield(String id, String userId, String leagueId,
                                      String targetPredictionId) {
        return new PowerUpUsage(id, userId, null, leagueId,
            PowerUpType.shield(), targetPredictionId, null, null);
    }

    /** Factory for a repick usage (actor changes their own pick after lock). */
    public static PowerUpUsage repick(String id, String userId, String leagueId,
                                      String targetPredictionId, String newPayloadJson) {
        return new PowerUpUsage(id, userId, null, leagueId,
            PowerUpType.repick(), targetPredictionId, null, newPayloadJson);
    }

    /**
     * Factory for a double-or-nothing usage (actor doubles the stake on their own
     * match prop). The usage row IS the multiplier flag; no payload mutation.
     */
    public static PowerUpUsage doubleOrNothing(String id, String userId, String leagueId,
                                               String targetPredictionId) {
        return new PowerUpUsage(id, userId, null, leagueId,
            PowerUpType.doubleOrNothing(), targetPredictionId, null, null);
    }

    /**
     * Factory for a spy usage (actor reveals a rival's pick). Carries the victim;
     * the usage row IS the unlock, no payload mutation.
     */
    public static PowerUpUsage spy(String id, String actorUserId, String victimUserId,
                                   String leagueId, String targetPredictionId) {
        return new PowerUpUsage(id, actorUserId, victimUserId, leagueId,
            PowerUpType.spy(), targetPredictionId, null, null);
    }

    /**
     * Factory for a paid-place usage (repesca): the actor PLACES a forgotten match
     * pick into a locked jornada. Unlike repick (which carries an EXISTING
     * prediction id), {@code newPredictionId} is the id of the prediction the
     * AFTER_COMMIT listener CREATES (locked) from {@code newPayloadJson}; it also
     * carries the prediction {@code type} and target {@code matchId} the listener
     * needs to build the aggregate.
     */
    public static PowerUpUsage paidPlace(String id, String userId, String leagueId,
                                         String newPredictionId, String type,
                                         String matchId, String newPayloadJson) {
        return new PowerUpUsage(id, userId, null, leagueId,
            PowerUpType.paidPlace(), newPredictionId, null, newPayloadJson, type, matchId);
    }

    // --- Domain mutators -------------------------------------------------------

    /** Coins debited + effect live. Idempotent. */
    public void markApplied() {
        if (this.status.isApplied()) {
            return;
        }
        this.status = PowerUpStatus.applied();
        this.appliedAt = LocalDateTime.now();
        touch();

        DomainEventPublisher.publish(new PowerUpApplied(
            this.id, this.type.value(), this.actorUserId, this.victimUserId,
            this.leagueId, this.targetPredictionId));
    }

    /** Action refused at validation — no charge. */
    public void markBlocked() {
        this.status = PowerUpStatus.blocked();
        touch();
    }

    /** Debit failed (insufficient coins) — nothing applied. */
    public void markFailed() {
        this.status = PowerUpStatus.failed();
        touch();
    }

    // --- Accessors -------------------------------------------------------------

    public String actorUserId()        { return actorUserId; }
    public String victimUserId()       { return victimUserId; }
    public String leagueId()           { return leagueId; }
    public PowerUpType type()          { return type; }
    public String targetPredictionId() { return targetPredictionId; }
    public String originalPayloadJson() { return originalPayloadJson; }
    public String newPayloadJson()     { return newPayloadJson; }
    public String placeType()          { return placeType; }
    public String placeMatchId()       { return placeMatchId; }
    public PowerUpStatus status()      { return status; }
    public LocalDateTime appliedAt()   { return appliedAt; }
}
