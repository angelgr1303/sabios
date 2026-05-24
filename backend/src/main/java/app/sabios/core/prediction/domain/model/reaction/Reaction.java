package app.sabios.core.prediction.domain.model.reaction;

import app.sabios.core.prediction.domain.command.reaction.AddReaction;
import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

/**
 * A single emoji reaction placed by a user on another member's prediction.
 *
 * <p>Each user can react exactly once per prediction (unique constraint on
 * {@code (prediction_id, user_id)}). Tapping again changes the emoji.
 */
@Entity
@Table(
    name = "reaction",
    uniqueConstraints = @UniqueConstraint(
        name = "ux_reaction_prediction_user",
        columnNames = {"prediction_id", "user_id"}
    ),
    indexes = {
        @Index(name = "ix_reaction_prediction", columnList = "prediction_id"),
        @Index(name = "ix_reaction_league_match", columnList = "league_id,target_id")
    }
)
@Access(AccessType.FIELD)
public class Reaction extends AggregateRoot {

    @Column(name = "prediction_id", length = 36, nullable = false)
    private String predictionId;

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    @Column(name = "league_id", length = 36, nullable = false)
    private String leagueId;

    @Column(name = "target_id", length = 64)
    private String targetId;

    @Column(name = "emoji", length = 32, nullable = false)
    private String emoji;

    protected Reaction() {
        // Hibernate requires a no-arg ctor.
    }

    public Reaction(AddReaction command) {
        super(command.id());
        this.predictionId = command.predictionId();
        this.userId = command.userId();
        this.leagueId = command.leagueId();
        this.targetId = command.targetId();
        this.emoji = command.emoji();
    }

    /**
     * Changes the emoji. Idempotent if already the same.
     */
    public void changeEmoji(String newEmoji) {
        if (this.emoji.equals(newEmoji)) return;
        this.emoji = newEmoji;
        touch();
    }

    // --- Accessors ---

    public String predictionId() { return predictionId; }
    public String userId()       { return userId; }
    public String leagueId()     { return leagueId; }
    public String targetId()     { return targetId; }
    public String emoji()        { return emoji; }
}
