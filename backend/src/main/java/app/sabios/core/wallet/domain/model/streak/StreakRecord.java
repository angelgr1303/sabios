package app.sabios.core.wallet.domain.model.streak;

import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.util.UUID;

/**
 * Per-(user, league, competition) prediction streak: how many consecutive
 * matchdays the user has placed at least one prediction in that league.
 *
 * <p>The streak is advanced by the wallet {@code MatchdayScored} listener: when
 * a matchday is consecutive to {@link #lastMatchday} the streak increments,
 * otherwise it resets to 1. The {@code prediction_streak} coin bonus is derived
 * from {@link #currentStreak} and credited idempotently via the ledger ref_id —
 * this record only tracks streak state, never coins.</p>
 *
 * <p>New table under hbm2ddl=update: every column has a {@code columnDefinition}
 * with a legacy-safe default so an ALTER/CREATE on an existing DB is painless.</p>
 */
@Entity
@Table(
    name = "streak_record",
    uniqueConstraints = @UniqueConstraint(
        name = "ux_streak_user_league_comp",
        columnNames = {"user_id", "league_id", "competition_code"}
    ),
    indexes = {
        @Index(name = "ix_streak_user_league_comp", columnList = "user_id,league_id,competition_code")
    }
)
@Access(AccessType.FIELD)
public class StreakRecord extends AggregateRoot {

    @Column(name = "user_id", length = 36, nullable = false, updatable = false,
            columnDefinition = "varchar(36) not null default ''")
    private String userId;

    @Column(name = "league_id", length = 36, nullable = false, updatable = false,
            columnDefinition = "varchar(36) not null default ''")
    private String leagueId;

    @Column(name = "competition_code", length = 16, nullable = false, updatable = false,
            columnDefinition = "varchar(16) not null default 'WC'")
    private String competitionCode;

    /** The last matchday counted into this streak (raw matchday string, e.g. "MD3"/"3"). */
    @Column(name = "last_matchday", length = 16, nullable = false,
            columnDefinition = "varchar(16) not null default ''")
    private String lastMatchday;

    @Column(name = "current_streak", nullable = false,
            columnDefinition = "int not null default 1")
    private int currentStreak;

    protected StreakRecord() {
        // Hibernate requires a no-arg ctor.
    }

    public StreakRecord(String userId, String leagueId, String competitionCode,
                        String matchday, int currentStreak) {
        super(UUID.randomUUID().toString());
        this.userId = userId;
        this.leagueId = leagueId;
        this.competitionCode = competitionCode;
        this.lastMatchday = matchday;
        this.currentStreak = currentStreak;
    }

    /**
     * Records that {@code matchday} (with the given integer ordinal) was played.
     * The streak only ever moves FORWARD: if {@code matchdayNumber} is exactly one
     * ordinal after the last counted matchday the streak grows; if it skips ahead
     * (a gap) it resets to 1.
     *
     * <p><b>Monotonic guard:</b> a matchday whose ordinal is {@code <=} the last
     * counted one is a no-op — it neither advances nor resets the streak. This
     * makes the streak robust against the two real re-entry cases that {@code
     * MatchdayScored} produces: (a) an admin score-correction of a PAST matchday
     * re-firing the event, and (b) a postponed fixture making an earlier matchday
     * complete AFTER a later one (endemic in club leagues). Without this guard a
     * past re-emission would destroy a legitimately-built streak. Re-recording the
     * exact same matchday string is also a no-op.</p>
     *
     * <p>Residual limitation (out of quick-win scope): because completeness arrives
     * in finish-order, a streak cannot retroactively credit a late-completing
     * earlier matchday — fully correct "predicted every existing matchday" tracking
     * would need matchday-existence awareness, not just finish-order events.</p>
     */
    public void recordMatchday(String matchday, int matchdayNumber, int lastMatchdayNumber) {
        if (matchday.equals(this.lastMatchday) || matchdayNumber <= lastMatchdayNumber) {
            return; // same/past matchday re-fired — leave the streak untouched
        }
        this.currentStreak = (matchdayNumber == lastMatchdayNumber + 1)
            ? this.currentStreak + 1
            : 1;
        this.lastMatchday = matchday;
        touch();
    }

    public String userId()          { return userId; }
    public String leagueId()        { return leagueId; }
    public String competitionCode() { return competitionCode; }
    public String lastMatchday()    { return lastMatchday; }
    public int currentStreak()      { return currentStreak; }
}
