package app.sabios.core.tournament.domain.model.player;

import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Per-(player, competition, season) running goal/assist tally.
 *
 * <p>{@link Player#tournamentGoals()} is a single global counter that every
 * competition's scorer sync overwrites, so a player appearing in two feeds
 * (e.g. a club star in both PD and CL) ends up with whichever competition
 * synced last. This aggregate scopes the tally so the prediction resolution
 * (Pichichi / top assister) can read the truth of ONE competition and season
 * without cross-contamination. Purely additive: the legacy {@code Player}
 * counters keep being written for the public views.
 *
 * <p>{@code teamId} is the team the player represented <em>in this
 * competition's feed</em> — unlike {@code Player#teamId()}, it is never
 * clobbered by another competition's sync, so {@code top_scorer_team} resolves
 * against the right squad.
 *
 * <p>{@code seasonId} is football-data's season id (nullable: legacy syncs ran
 * before the fixture feed delivered season ids). One row per season, so a past
 * season's final tallies stay frozen once the next season starts syncing.
 */
@Entity
@Table(
    name = "player_competition_stat",
    uniqueConstraints = @UniqueConstraint(
        name = "ux_pcs_player_comp_season",
        columnNames = {"player_id", "competition_code", "season_id"}
    ),
    indexes = {
        // ix_pcs_comp_goals / ix_pcs_comp_assists — the scoped top-scorer /
        // top-assister queries ORDER BY goals/assists within a competition.
        @Index(name = "ix_pcs_comp_goals", columnList = "competition_code,goals"),
        @Index(name = "ix_pcs_comp_assists", columnList = "competition_code,assists")
    }
)
@Access(AccessType.FIELD)
public class PlayerCompetitionStat extends AggregateRoot {

    @Column(name = "player_id", length = 36, nullable = false)
    private String playerId;

    @Column(name = "competition_code", length = 16, nullable = false)
    private String competitionCode;

    /** football-data season id; {@code null} when the feed had none yet. */
    @Column(name = "season_id")
    private Integer seasonId;

    @Column(name = "team_id", length = 36)
    private String teamId;

    @Column(name = "goals", nullable = false)
    private int goals;

    @Column(name = "assists", nullable = false)
    private int assists;

    protected PlayerCompetitionStat() {
        // Hibernate requires a no-arg ctor.
    }

    public PlayerCompetitionStat(String id,
                                 String playerId,
                                 String competitionCode,
                                 Integer seasonId,
                                 String teamId) {
        super(id);
        this.playerId = playerId;
        this.competitionCode = competitionCode;
        this.seasonId = seasonId;
        this.teamId = teamId;
        this.goals = 0;
        this.assists = 0;
    }

    /** Overwrite the running tally with the feed's totals (idempotent). */
    public void updateStats(int goals, int assists, String teamId) {
        if (goals < 0 || assists < 0) {
            throw new IllegalArgumentException("Player stats cannot be negative.");
        }
        boolean changed = false;
        if (goals != this.goals || assists != this.assists) {
            this.goals = goals;
            this.assists = assists;
            changed = true;
        }
        if (teamId != null && !teamId.equals(this.teamId)) {
            this.teamId = teamId;
            changed = true;
        }
        if (changed) {
            touch();
        }
    }

    // --- Accessors -------------------------------------------------------------

    public String playerId()        { return playerId; }
    public String competitionCode() { return competitionCode; }
    public Integer seasonId()       { return seasonId; }
    public String teamId()          { return teamId; }
    public int goals()              { return goals; }
    public int assists()            { return assists; }
}
