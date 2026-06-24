package app.sabios.core.powerup.application.command;

import app.sabios.core.powerup.application.LeaguePurchaseConfig;
import app.sabios.core.powerup.domain.command.ActivateShield;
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
 * Validates and records a {@code shield} power-up — protects the actor's own
 * match prediction from sabotage. The usage row IS the protection; there is no
 * prediction mutation. Coins are debited AFTER_COMMIT.
 *
 * <p>Allowed any time before the pick is scored (you shield proactively, before
 * a rival can sabotage). Idempotent on the protection: a second active shield on
 * the same pick is rejected so the actor isn't charged twice.</p>
 */
@Component
public class ActivateShieldHandler implements CommandHandler<ActivateShield> {

    private final PredictionRepository predictions;
    private final PowerUpUsageRepository usages;
    private final LeagueCoinsState leagueCoins;
    private final LeaguePurchaseConfig purchaseConfig;
    private final PowerUpCostConfig costs;

    public ActivateShieldHandler(PredictionRepository predictions,
                                 PowerUpUsageRepository usages,
                                 LeagueCoinsState leagueCoins,
                                 LeaguePurchaseConfig purchaseConfig,
                                 PowerUpCostConfig costs) {
        this.predictions = predictions;
        this.usages = usages;
        this.leagueCoins = leagueCoins;
        this.purchaseConfig = purchaseConfig;
        this.costs = costs;
    }

    @Override
    public Object handle(ActivateShield command) {
        if (!leagueCoins.coinsEnabled(command.leagueId())) {
            throw PowerUpException.coinsDisabled();
        }
        if (!purchaseConfig.isAllowed(command.leagueId(), PowerUpType.SHIELD)) {
            throw PowerUpException.purchaseNotAllowed(PowerUpType.SHIELD);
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
        // Already protected — don't charge again.
        if (usages.hasActiveShield(command.userId(), command.targetPredictionId())) {
            return Map.of("id", command.id(), "cost", 0, "alreadyShielded", true);
        }

        PowerUpUsage usage = PowerUpUsage.shield(
            command.id(),
            command.userId(),
            command.leagueId(),
            command.targetPredictionId()
        );
        usages.save(usage);

        return Map.of("id", usage.id(), "cost", costs.shield());
    }
}
