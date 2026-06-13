package app.sabios.core.wallet.infrastructure.listener.sync;

import app.sabios.core.prediction.domain.event.PredictionScored;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.wallet.application.LeagueCoinsState;
import app.sabios.core.wallet.domain.command.CreditCoins;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.core.wallet.infrastructure.config.CoinRewardConfig;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Awards SabiCoins when a prediction is scored with a positive point total and
 * the league has the coin economy enabled.
 *
 * <p>Runs AFTER_COMMIT (the scoring tx has persisted points) in a fresh
 * REQUIRES_NEW transaction so this side effect cannot poison the scoring tx.
 * Crediting is delegated to {@code CreditCoins} via the bus — calling the bus
 * from an AFTER_COMMIT listener is the sanctioned cross-command chaining path
 * (never from inside a CommandHandler).</p>
 *
 * <p>Idempotency is owned by the wallet: {@code refType="prediction"},
 * {@code refId=predictionId} means a given prediction credits coins at most
 * once, even if the scoring listener re-fires (e.g. score correction).</p>
 */
@Component
public class OnPredictionScoredCreditCoinsSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnPredictionScoredCreditCoinsSpringListener.class);

    private static final String REF_TYPE = "prediction";

    private final CommandBus bus;
    private final PredictionRepository predictions;
    private final LeagueCoinsState leagueCoins;
    private final CoinRewardConfig rewards;

    public OnPredictionScoredCreditCoinsSpringListener(CommandBus bus,
                                                       PredictionRepository predictions,
                                                       LeagueCoinsState leagueCoins,
                                                       CoinRewardConfig rewards) {
        this.bus = bus;
        this.predictions = predictions;
        this.leagueCoins = leagueCoins;
        this.rewards = rewards;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<PredictionScored> event) {
        PredictionScored scored = event.getDomainEvent();

        // Only reward predictions that actually earned points.
        if (scored.pointsAwarded() <= 0) return;

        // League owner must have the coin economy switched on (fail CLOSED).
        if (!leagueCoins.coinsEnabled(scored.leagueId())) return;

        // The event doesn't carry the prediction type; load it to pick the bucket.
        Prediction prediction = predictions.findBy(scored.predictionId()).orElse(null);
        if (prediction == null) return;

        String type = prediction.type().value();
        int amount = rewards.rewardFor(type);
        if (amount <= 0) return;

        bus.handle(new CreditCoins(
            scored.userId(),
            amount,
            CoinReason.PREDICTION_REWARD,
            REF_TYPE,
            scored.predictionId()
        ));

        log.info("[coins] prediction-reward credited -- userId={}, leagueId={}, type={}, amount={}, predictionId={}",
            scored.userId(), scored.leagueId(), type, amount, scored.predictionId());
    }
}
