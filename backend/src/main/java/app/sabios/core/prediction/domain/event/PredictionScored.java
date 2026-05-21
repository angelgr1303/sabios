package app.sabios.core.prediction.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published when a prediction receives a score (zero or positive).
 */
public class PredictionScored extends DomainEvent<Command> {

    private final String predictionId;
    private final String userId;
    private final String leagueId;
    private final int pointsAwarded;

    public PredictionScored() {
        super();
        this.predictionId = null;
        this.userId = null;
        this.leagueId = null;
        this.pointsAwarded = 0;
    }

    public PredictionScored(String predictionId, String userId, String leagueId, int pointsAwarded) {
        super();
        this.predictionId = predictionId;
        this.userId = userId;
        this.leagueId = leagueId;
        this.pointsAwarded = pointsAwarded;
    }

    public String predictionId() { return predictionId; }
    public String userId()       { return userId; }
    public String leagueId()     { return leagueId; }
    public int pointsAwarded()   { return pointsAwarded; }
}
