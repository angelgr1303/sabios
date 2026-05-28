package app.sabios.core.tournament.domain.model.player;

import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * Aggregate for a tournament player.
 *
 * <p>Running stats ({@code tournamentGoals}, {@code tournamentAssists}) are
 * mutated by the ingestion handlers from football-data.org's
 * {@code /scorers} endpoint and consumed by the prediction scoring engine.
 */
@Entity
@Table(name = "player")
@Access(AccessType.FIELD)
public class Player extends AggregateRoot {

    @Column(name = "external_id", nullable = false, unique = true)
    private Integer externalId;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 50)
    private String position;

    @Column(name = "team_id", length = 36, nullable = false)
    private String teamId;

    @Column(name = "tournament_goals", nullable = false)
    private int tournamentGoals;

    @Column(name = "tournament_assists", nullable = false)
    private int tournamentAssists;

    /**
     * Whether the player is in the team's current squad as last reported by the
     * provider. Soft-delete flag: a player dropped from the squad is set
     * inactive (not removed) so the public lists hide them while existing
     * predictions that reference the id can still resolve their name. The DB
     * default keeps every pre-existing row active when the column is added.
     */
    @Column(name = "active", nullable = false, columnDefinition = "boolean not null default true")
    private boolean active = true;

    protected Player() {
        // Hibernate requires a no-arg ctor.
    }

    public Player(String id,
                  Integer externalId,
                  String name,
                  String position,
                  String teamId) {
        super(id);
        this.externalId = externalId;
        this.name = name;
        this.position = position;
        this.teamId = teamId;
        this.tournamentGoals = 0;
        this.tournamentAssists = 0;
        this.active = true;
    }

    public void updateProfile(String name, String position, String teamId) {
        boolean changed = false;
        if (name != null && !name.equals(this.name)) {
            this.name = name;
            changed = true;
        }
        if (position != null && !position.equals(this.position)) {
            this.position = position;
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

    public void updateStats(int goals, int assists) {
        if (goals < 0 || assists < 0) {
            throw new IllegalArgumentException("Player stats cannot be negative.");
        }
        if (goals == this.tournamentGoals && assists == this.tournamentAssists) {
            return;
        }
        this.tournamentGoals = goals;
        this.tournamentAssists = assists;
        touch();
    }

    /** Mark the player as part of the current squad (idempotent). */
    public void activate() {
        if (!this.active) {
            this.active = true;
            touch();
        }
    }

    /** Mark the player as no longer in the current squad (idempotent). */
    public void deactivate() {
        if (this.active) {
            this.active = false;
            touch();
        }
    }

    // --- Accessors -------------------------------------------------------------

    public Integer externalId()       { return externalId; }
    public String name()              { return name; }
    public String position()          { return position; }
    public String teamId()            { return teamId; }
    public int tournamentGoals()      { return tournamentGoals; }
    public int tournamentAssists()    { return tournamentAssists; }
    public boolean isActive()         { return active; }
}
