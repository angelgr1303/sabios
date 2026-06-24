package app.sabios.core.powerup.application.command;

import app.sabios.core.powerup.application.LeaguePurchaseConfig;
import app.sabios.core.powerup.application.PowerUpWindow;
import app.sabios.core.powerup.domain.command.SabotagePrediction;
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

import java.util.List;
import java.util.Map;

/**
 * Validates and records a {@code sabotage} power-up. Does NOT debit coins or
 * mutate the victim's prediction — that happens AFTER_COMMIT in
 * {@code OnPowerUpRequestedApplySpringListener} (the aggregate emits
 * {@code PowerUpRequested} on creation).
 *
 * <p>Validation: coins enabled, target prediction owned by the victim and
 * match-level, the actor is not the victim, the jornada/match has started, the
 * prediction is not yet scored, the victim's pick is NOT shielded, the pick has
 * not already been sabotaged, and the per-actor-per-matchday cap is not hit. Any
 * failure throws a {@link PowerUpException} — no row, no charge.</p>
 */
@Component
public class SabotagePredictionHandler implements CommandHandler<SabotagePrediction> {

    private final PredictionRepository predictions;
    private final PowerUpUsageRepository usages;
    private final LeagueCoinsState leagueCoins;
    private final LeaguePurchaseConfig purchaseConfig;
    private final PowerUpWindow window;
    private final PowerUpCostConfig costs;

    public SabotagePredictionHandler(PredictionRepository predictions,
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
    public Object handle(SabotagePrediction command) {
        if (!leagueCoins.coinsEnabled(command.leagueId())) {
            throw PowerUpException.coinsDisabled();
        }
        if (!purchaseConfig.isAllowed(command.leagueId(), PowerUpType.SABOTAGE)) {
            throw PowerUpException.purchaseNotAllowed(PowerUpType.SABOTAGE);
        }
        if (command.actorUserId().equals(command.victimUserId())) {
            throw PowerUpException.cannotTargetSelf();
        }

        Prediction target = predictions.find(command.targetPredictionId());
        if (!target.leagueId().equals(command.leagueId())
            || !target.userId().equals(command.victimUserId())) {
            throw PowerUpException.notOwned();
        }
        if (!target.type().isMatchLevel()) {
            throw PowerUpException.wrongType();
        }
        if (target.isScored()) {
            throw PowerUpException.alreadyScored();
        }
        // Hard deadline: you can change a rival's pick only BEFORE the match
        // kicks off. Once that match is underway the pick is frozen, even with
        // coins. (Free editing already closed earlier at the jornada start.)
        if (window.matchKickedOff(target)) {
            throw PowerUpException.windowClosed();
        }
        // A shielded pick is immune — reject with NO charge.
        if (usages.hasActiveShield(command.victimUserId(), command.targetPredictionId())) {
            throw PowerUpException.victimShielded();
        }
        // One sabotage per pick.
        if (usages.findAppliedSabotage(command.targetPredictionId()).isPresent()) {
            throw PowerUpException.alreadySabotaged();
        }
        // Per-actor-per-matchday cap.
        int cap = costs.sabotageCapPerActorPerMatchday();
        List<String> matchdayTargets = window.matchdayTargetPredictionIds(command.leagueId(), target);
        long used = usages.countSabotageByActorForTargets(command.actorUserId(), command.leagueId(), matchdayTargets);
        if (used >= cap) {
            throw PowerUpException.capReached(cap);
        }

        PowerUpUsage usage = PowerUpUsage.sabotage(
            command.id(),
            command.actorUserId(),
            command.victimUserId(),
            command.leagueId(),
            command.targetPredictionId(),
            target.payloadJson(),       // snapshot the original before it is overwritten
            command.newPayloadJson()    // the replacement the listener will write
        );
        usages.save(usage);

        return Map.of("id", usage.id(), "cost", costs.sabotage());
    }
}
