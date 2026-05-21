package app.sabios.core.prediction.domain.model;

import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Per-league override of a {@link ScoringRule}. When present for a given
 * {@code (leagueId, ruleKey)} pair, the {@code ScoringService} uses this
 * value instead of the global default. Only Platinum leagues are allowed
 * to write these — the handler enforces the tier gate.
 */
@Entity
@Table(
    name = "league_scoring_rule",
    uniqueConstraints = @UniqueConstraint(
        name = "ux_league_scoring_rule",
        columnNames = { "league_id", "rule_key" }
    )
)
@Access(AccessType.FIELD)
public class LeagueScoringRule extends AggregateRoot {

    @Column(name = "league_id", length = 36, nullable = false)
    private String leagueId;

    @Column(name = "rule_key", length = 64, nullable = false)
    private String ruleKey;

    @Column(name = "points", nullable = false)
    private int points;

    protected LeagueScoringRule() {}

    public LeagueScoringRule(String id, String leagueId, String ruleKey, int points) {
        super(id);
        this.leagueId = leagueId;
        this.ruleKey = ruleKey;
        this.points = points;
    }

    public void setPoints(int points) {
        this.points = points;
        touch();
    }

    public String leagueId() { return leagueId; }
    public String ruleKey()  { return ruleKey; }
    public int points()      { return points; }
}
