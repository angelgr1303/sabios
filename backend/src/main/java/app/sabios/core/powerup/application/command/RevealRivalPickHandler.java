package app.sabios.core.powerup.application.command;

import app.sabios.core.powerup.application.LeaguePurchaseConfig;
import app.sabios.core.powerup.application.PowerUpWindow;
import app.sabios.core.powerup.domain.command.RevealRivalPick;
import app.sabios.core.powerup.domain.model.PowerUpException;
import app.sabios.core.powerup.domain.model.PowerUpType;
import app.sabios.core.powerup.domain.model.PowerUpUsage;
import app.sabios.core.powerup.domain.model.PowerUpUsageRepository;
import app.sabios.core.powerup.infrastructure.config.PowerUpCostConfig;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.wallet.application.LeagueCoinsState;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Validates and records a {@code spy} power-up — the actor pays to reveal a
 * rival's pick before the match kicks off. The reveal is per-actor: only the
 * buyer sees the spied pick early (the read-path enriches their roster); the rest
 * of the league waits for the normal reveal. No payload mutation. Coins are
 * debited AFTER_COMMIT.
 *
 * <p>Validation: coins enabled, the actor is not the victim, the target belongs
 * to the victim in this league, the match has not kicked off (otherwise the pick
 * is about to be revealed for free), not yet scored, and the actor has not
 * already spied this pick (don't charge twice).</p>
 */
@Component
public class RevealRivalPickHandler implements CommandHandler<RevealRivalPick> {

    private final PredictionRepository predictions;
    private final PowerUpUsageRepository usages;
    private final LeagueCoinsState leagueCoins;
    private final LeaguePurchaseConfig purchaseConfig;
    private final PowerUpWindow window;
    private final PowerUpCostConfig costs;

    public RevealRivalPickHandler(PredictionRepository predictions,
                                  PowerUpUsageRepository usages,
                                  LeagueCoinsState leagueCoins,
                                  LeaguePurchaseConfig purchaseConfig,
                                  PowerUpWindow window,
                                  PowerUpCostConfig costs) {
        this.predictions = predictions;
        this.usages = usages;
        this.leagueCoins = leagueCoins;
        this.purchaseConfig = purchaseConfig;
        this.window = window;
        this.costs = costs;
    }

    @Override
    public Object handle(RevealRivalPick command) {
        if (!leagueCoins.coinsEnabled(command.leagueId())) {
            throw PowerUpException.coinsDisabled();
        }
        if (!purchaseConfig.isAllowed(command.leagueId(), PowerUpType.SPY)) {
            throw PowerUpException.purchaseNotAllowed(PowerUpType.SPY);
        }
        if (command.actorUserId().equals(command.victimUserId())) {
            throw PowerUpException.cannotTargetSelf();
        }

        Prediction target = predictions.find(command.targetPredictionId());
        if (!target.leagueId().equals(command.leagueId())
            || !target.userId().equals(command.victimUserId())) {
            throw PowerUpException.notOwned();
        }
        if (target.isScored()) {
            throw PowerUpException.alreadyScored();
        }
        // Hard deadline: spying only makes sense BEFORE the match kicks off; once
        // it does the pick is revealed for free to everyone.
        if (window.matchKickedOff(target)) {
            throw PowerUpException.windowClosed();
        }
        // One spy per actor per pick — don't charge twice.
        if (usages.hasSpyByActor(command.actorUserId(), command.targetPredictionId())) {
            throw PowerUpException.alreadySpied();
        }

        PowerUpUsage usage = PowerUpUsage.spy(
            command.id(),
            command.actorUserId(),
            command.victimUserId(),
            command.leagueId(),
            command.targetPredictionId()
        );
        usages.save(usage);

        return Map.of("id", usage.id(), "cost", costs.spy());
    }
}
