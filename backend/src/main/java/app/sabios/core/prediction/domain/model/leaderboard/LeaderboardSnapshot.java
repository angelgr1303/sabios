package app.sabios.core.prediction.domain.model.leaderboard;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

/**
 * Projection entity: one row per league member per matchday, recording their
 * position and accumulated points at that scoring round.
 *
 * <p>Not an aggregate — this is a read-model persisted after scoring completes.
 * The unique constraint guarantees idempotent upserts.</p>
 */
@Entity
@Table(
    name = "leaderboard_snapshot",
    uniqueConstraints = @UniqueConstraint(
        name = "ux_snapshot_league_user_matchday",
        columnNames = {"league_id", "user_id", "matchday"}
    ),
    indexes = {
        @Index(name = "ix_snapshot_league_matchday", columnList = "league_id,matchday")
    }
)
@Access(AccessType.FIELD)
public class LeaderboardSnapshot {

    @Id
    @Column(length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "league_id", length = 36, nullable = false)
    private String leagueId;

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    @Column(name = "matchday", length = 20, nullable = false)
    private String matchday;

    @Column(name = "position", nullable = false)
    private int position;

    @Column(name = "points", nullable = false)
    private long points;

    @Column(name = "snapshot_at", nullable = false)
    private LocalDateTime snapshotAt;

    protected LeaderboardSnapshot() {
        // Hibernate requires a no-arg ctor.
    }

    public LeaderboardSnapshot(String id, String leagueId, String userId, String matchday, int position, long points, LocalDateTime snapshotAt) {
        this.id = id;
        this.leagueId = leagueId;
        this.userId = userId;
        this.matchday = matchday;
        this.position = position;
        this.points = points;
        this.snapshotAt = snapshotAt;
    }

    // --- Accessors ---

    public String id()              { return id; }
    public String leagueId()        { return leagueId; }
    public String userId()          { return userId; }
    public String matchday()        { return matchday; }
    public int position()           { return position; }
    public long points()            { return points; }
    public LocalDateTime snapshotAt() { return snapshotAt; }

    // --- Mutators for upsert ---

    public void updatePosition(int position, long points, LocalDateTime snapshotAt) {
        this.position = position;
        this.points = points;
        this.snapshotAt = snapshotAt;
    }
}
