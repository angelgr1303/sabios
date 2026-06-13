package app.sabios.core.wallet.infrastructure.listener.sync;

import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.domain.event.PredictionScored;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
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
    private final MatchRepository matches;
    private final PredictionPayloads payloads;

    public OnPredictionScoredCreditCoinsSpringListener(CommandBus bus,
                                                       PredictionRepository predictions,
                                                       LeagueCoinsState leagueCoins,
                                                       CoinRewardConfig rewards,
                                                       MatchRepository matches,
                                                       PredictionPayloads payloads) {
        this.bus = bus;
        this.predictions = predictions;
        this.leagueCoins = leagueCoins;
        this.rewards = rewards;
        this.matches = matches;
        this.payloads = payloads;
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
        // match_exact pays two tiers: the full reward for the EXACT score, a
        // smaller one for getting only the 1X2 outcome right. (Scoring already
        // awards partial points for a correct outcome, hence pointsAwarded>0.)
        int amount = prediction.type().isMatchExact()
            ? matchExactReward(prediction)
            : rewards.rewardFor(type);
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

    /**
     * Full reward for an EXACT score, the smaller outcome reward when only the
     * 1X2 was right. Defaults to the outcome reward if the match or payload can't
     * be read (we only get here with pointsAwarded&gt;0, i.e. at least the outcome
     * was correct).
     */
    private int matchExactReward(Prediction prediction) {
        Match match = matches.findBy(prediction.targetId()).orElse(null);
        if (match == null || match.homeGoals() == null || match.awayGoals() == null
            || prediction.payloadJson() == null) {
            return rewards.matchOutcome();
        }
        try {
            MatchExactPayload p = (MatchExactPayload)
                payloads.deserialize(prediction.payloadJson(), prediction.type());
            boolean exact = p.homeGoals() == match.homeGoals()
                && p.awayGoals() == match.awayGoals();
            return exact ? rewards.matchExact() : rewards.matchOutcome();
        } catch (RuntimeException e) {
            return rewards.matchOutcome();
        }
    }
}
