package app.sabios.core.prediction.application.query;

import app.sabios.core.prediction.domain.model.Prediction;

import java.time.LocalDateTime;

/**
 * Read model for a single prediction.
 */
public class PredictionView {

    public String id;
    public String userId;
    public String leagueId;
    public String type;
    public String targetId;
    public String payloadJson;
    public LocalDateTime placedAt;
    public LocalDateTime lockedAt;
    public int pointsAwarded;
    public LocalDateTime scoredAt;
    public boolean isJoker;
    public boolean isLocked;
    public boolean isScored;

    public PredictionView() {
        // for serialization frameworks
    }

    public PredictionView(Prediction p) {
        this.id = p.id();
        this.userId = p.userId();
        this.leagueId = p.leagueId();
        this.type = p.type().value();
        this.targetId = p.targetId();
        this.payloadJson = p.payloadJson();
        this.placedAt = p.placedAt();
        this.lockedAt = p.lockedAt();
        this.pointsAwarded = p.pointsAwarded();
        this.scoredAt = p.scoredAt();
        this.isJoker = p.isJoker();
        this.isLocked = p.isLocked();
        this.isScored = p.isScored();
    }
}
