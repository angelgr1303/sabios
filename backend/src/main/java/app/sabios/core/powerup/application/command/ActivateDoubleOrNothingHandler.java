package app.sabios.core.powerup.application.command;

import app.sabios.core.powerup.application.LeaguePurchaseConfig;
import app.sabios.core.powerup.application.PowerUpWindow;
import app.sabios.core.powerup.domain.command.ActivateDoubleOrNothing;
import app.sabios.core.powerup.domain.model.PowerUpException;
import app.sabios.core.powerup.domain.model.PowerUpType;
import app.sabios.core.powerup.domain.model.PowerUpUsage;
import app.sabios.core.powerup.domain.model.PowerUpUsageRepository;
import app.sabios.core.powerup.infrastructure.config.PowerUpCostConfig;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.wallet.application.LeagueCoinsState;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Validates and records a {@code double_or_nothing} power-up — the actor doubles
 * the stake on their OWN match prop pick ({@code match_mvp} / {@code match_cards}
 * / {@code match_scorer}). The coin cost is the stake; the usage row is the ×2
 * flag the scoring engine reads through {@code PredictionStakeMultiplierPort}.
 * No payload mutation. Coins are debited AFTER_COMMIT.
 *
 * <p>Validation: coins enabled, owned by the actor, the prop is one of the three
 * doubled-eligible match props, the match has not kicked off, not yet scored, and
 * no double-or-nothing is already active on the pick (don't charge twice).</p>
 */
@Component
public class ActivateDoubleOrNothingHandler implements CommandHandler<ActivateDoubleOrNothing> {

    private final PredictionRepository predictions;
    private final PowerUpUsageRepository usages;
    private final LeagueCoinsState leagueCoins;
    private final LeaguePurchaseConfig purchaseConfig;
    private final PowerUpWindow window;
    private final PowerUpCostConfig costs;

    public ActivateDoubleOrNothingHandler(PredictionRepository predictions,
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
    public Object handle(ActivateDoubleOrNothing command) {
        if (!leagueCoins.coinsEnabled(command.leagueId())) {
            throw PowerUpException.coinsDisabled();
        }
        if (!purchaseConfig.isAllowed(command.leagueId(), PowerUpType.DOUBLE_OR_NOTHING)) {
            throw PowerUpException.purchaseNotAllowed(PowerUpType.DOUBLE_OR_NOTHING);
        }

        Prediction target = predictions.find(command.targetPredictionId());
        if (!target.leagueId().equals(command.leagueId())
            || !target.userId().equals(command.userId())) {
            throw PowerUpException.notOwned();
        }
        // Only the three per-match PROP types can be doubled (NOT match_exact):
        // the scoring multiplier only applies to mvp/cards/scorer.
        PredictionType type = target.type();
        if (!(type.isMatchMvp() || type.isMatchCards() || type.isMatchScorer() || type.isMatchAssister())) {
            throw PowerUpException.wrongType();
        }
        if (target.isScored()) {
            throw PowerUpException.alreadyScored();
        }
        // Hard deadline: you may stake only BEFORE the match kicks off.
        if (window.matchKickedOff(target)) {
            throw PowerUpException.windowClosed();
        }
        // One double-or-nothing per pick — don't charge twice.
        if (usages.hasAppliedDoubleOrNothing(command.targetPredictionId())) {
            throw PowerUpException.alreadyDoubled();
        }

        PowerUpUsage usage = PowerUpUsage.doubleOrNothing(
            command.id(),
            command.userId(),
            command.leagueId(),
            command.targetPredictionId()
        );
        usages.save(usage);

        return Map.of("id", usage.id(), "cost", costs.doubleOrNothing());
    }
}
