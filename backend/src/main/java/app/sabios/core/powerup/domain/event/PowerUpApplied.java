package app.sabios.core.powerup.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published once a power-up's coins are debited and its effect is live. Useful
 * for future notifications / achievements; emitted from the
 * {@link app.sabios.core.powerup.domain.model.PowerUpUsage} aggregate when it is
 * marked applied.
 */
public class PowerUpApplied extends DomainEvent<Command> {

    private final String usageId;
    private final String type;
    private final String actorUserId;
    private final String victimUserId;
    private final String leagueId;
    private final String targetPredictionId;

    public PowerUpApplied() {
        super();
        this.usageId = null;
        this.type = null;
        this.actorUserId = null;
        this.victimUserId = null;
        this.leagueId = null;
        this.targetPredictionId = null;
    }

    public PowerUpApplied(String usageId, String type, String actorUserId,
                          String victimUserId, String leagueId, String targetPredictionId) {
        super();
        this.usageId = usageId;
        this.type = type;
        this.actorUserId = actorUserId;
        this.victimUserId = victimUserId;
        this.leagueId = leagueId;
        this.targetPredictionId = targetPredictionId;
    }

    public String usageId()            { return usageId; }
    public String type()               { return type; }
    public String actorUserId()        { return actorUserId; }
    public String victimUserId()       { return victimUserId; }
    public String leagueId()           { return leagueId; }
    public String targetPredictionId() { return targetPredictionId; }
}
