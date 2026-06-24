package app.sabios.core.powerup.application.command;

import app.sabios.core.powerup.application.LeaguePurchaseConfig;
import app.sabios.core.powerup.application.PowerUpWindow;
import app.sabios.core.powerup.domain.command.RepickAfterLock;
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
 * Validates and records a {@code repick} power-up — the actor changes their own
 * MVP/goalscorer pick after the jornada has started (bypasses the normal lock
 * via this paid path). Coins are debited and the prediction is overwritten
 * AFTER_COMMIT.
 *
 * <p>Validation: coins enabled, owned by the actor, match-level, the jornada has
 * started (otherwise the normal free edit applies), and not yet scored.</p>
 */
@Component
public class RepickAfterLockHandler implements CommandHandler<RepickAfterLock> {

    private final PredictionRepository predictions;
    private final PowerUpUsageRepository usages;
    private final LeagueCoinsState leagueCoins;
    private final LeaguePurchaseConfig purchaseConfig;
    private final PowerUpWindow window;
    private final PowerUpCostConfig costs;

    public RepickAfterLockHandler(PredictionRepository predictions,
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
    public Object handle(RepickAfterLock command) {
        if (!leagueCoins.coinsEnabled(command.leagueId())) {
            throw PowerUpException.coinsDisabled();
        }
        if (!purchaseConfig.isAllowed(command.leagueId(), PowerUpType.REPICK)) {
            throw PowerUpException.purchaseNotAllowed(PowerUpType.REPICK);
        }

        Prediction target = predictions.find(command.targetPredictionId());
        if (!target.leagueId().equals(command.leagueId())
            || !target.userId().equals(command.userId())) {
            throw PowerUpException.notOwned();
        }
        if (!target.type().isMatchLevel()) {
            throw PowerUpException.wrongType();
        }
        if (target.isScored()) {
            throw PowerUpException.alreadyScored();
        }
        // Hard deadline: MVP/scorer can be changed only BEFORE the match kicks
        // off (lineup news, late injuries). Once the match starts it's frozen,
        // even with coins. Free editing already closed at the jornada start.
        if (window.matchKickedOff(target)) {
            throw PowerUpException.windowClosed();
        }

        // Snapshot the original so the listener can carry the new payload; the
        // actual prediction mutation happens AFTER_COMMIT through the prediction
        // context (SetPredictionByPowerUp).
        PowerUpUsage usage = PowerUpUsage.repick(
            command.id(),
            command.userId(),
            command.leagueId(),
            command.targetPredictionId(),
            command.newPayloadJson()
        );
        usages.save(usage);

        return Map.of("id", usage.id(), "cost", costs.repick());
    }
}
