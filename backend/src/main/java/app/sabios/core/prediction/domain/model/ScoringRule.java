package app.sabios.core.prediction.domain.model;

import app.sabios.core.prediction.domain.command.UpsertScoringRule;
import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Configurable scoring rule (e.g. {@code match_exact_score = 5}). Stored in
 * the DB so weights can be tuned without redeploying.
 */
@Entity
@Table(
    name = "scoring_rule",
    uniqueConstraints = @UniqueConstraint(name = "ux_scoring_rule_key", columnNames = "rule_key"),
    indexes = @Index(name = "ix_scoring_rule_key", columnList = "rule_key")
)
@Access(AccessType.FIELD)
public class ScoringRule extends AggregateRoot {

    @Column(name = "rule_key", length = 64, nullable = false)
    private String ruleKey;

    @Column(name = "points", nullable = false)
    private int points;

    protected ScoringRule() {
        // Hibernate requires a no-arg ctor.
    }

    public ScoringRule(UpsertScoringRule command) {
        super(command.id());
        this.ruleKey = command.ruleKey();
        this.points = command.points();
    }

    public void setPoints(int points) {
        this.points = points;
        touch();
    }

    public String ruleKey() { return ruleKey; }
    public int points()     { return points; }
}
