package app.sabios.core.powerup.infrastructure.listener.sync;

import app.sabios.core.powerup.domain.event.PowerUpRequested;
import app.sabios.core.powerup.domain.model.PowerUpUsage;
import app.sabios.core.powerup.domain.model.PowerUpUsageRepository;
import app.sabios.core.powerup.infrastructure.config.PowerUpCostConfig;
import app.sabios.core.prediction.domain.command.PlacePredictionByPowerUp;
import app.sabios.core.prediction.domain.command.SetPredictionByPowerUp;
import app.sabios.core.wallet.domain.command.DebitCoins;
import app.sabios.core.wallet.domain.exception.InsufficientCoinsException;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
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
 * Applies a power-up after its {@link PowerUpUsage} row has committed.
 *
 * <p>Runs AFTER_COMMIT in a fresh REQUIRES_NEW transaction (mirrors
 * {@code OnPredictionScoredCreditCoinsSpringListener}). Calling the bus from an
 * AFTER_COMMIT listener is the sanctioned cross-command chaining path — never
 * from inside a CommandHandler.</p>
 *
 * <p><b>Consistency model — debit FIRST, then mutate.</b> Coins are charged
 * before the effect. If the debit throws {@link InsufficientCoinsException} the
 * usage is marked {@code failed} and nothing else happens (no mutation, no
 * protection). The debit is idempotent ({@code refType="powerup"},
 * {@code refId=usageId}) so a re-fire never double-charges. For sabotage/repick
 * the prediction mutation is dispatched into the prediction context via
 * {@code SetPredictionByPowerUp}; for shield the usage row itself is the
 * protection so no further command is needed. The usage is then marked
 * {@code applied}.</p>
 *
 * <p>Partial-failure note: debit and mutate run in the SAME REQUIRES_NEW tx, so
 * if the prediction mutation throws, the whole listener tx rolls back —
 * including the debit (the ledger entry never commits) and the {@code applied}
 * flag. The pending usage row from the original tx survives; it can be retried
 * idempotently. Net effect: a power-up never charges without applying.</p>
 */
@Component
public class OnPowerUpRequestedApplySpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnPowerUpRequestedApplySpringListener.class);

    private static final String REF_TYPE = "powerup";

    private final CommandBus bus;
    private final PowerUpUsageRepository usages;
    private final PowerUpCostConfig costs;

    public OnPowerUpRequestedApplySpringListener(CommandBus bus,
                                                 PowerUpUsageRepository usages,
                                                 PowerUpCostConfig costs) {
        this.bus = bus;
        this.usages = usages;
        this.costs = costs;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<PowerUpRequested> event) {
        String usageId = event.getDomainEvent().usageId();
        PowerUpUsage usage = usages.findBy(usageId).orElse(null);
        if (usage == null) return;
        if (!usage.status().isPending()) return; // already applied/failed — idempotent.

        String type = usage.type().value();
        int cost = costs.costFor(type);

        // 1) DEBIT FIRST. Insufficient balance → mark failed and stop.
        try {
            bus.handle(new DebitCoins(
                usage.actorUserId(),
                cost,
                reasonFor(type),
                REF_TYPE,
                usage.id()
            ));
        } catch (InsufficientCoinsException e) {
            usage.markFailed();
            usages.save(usage);
            log.info("[powerup] debit failed (insufficient coins) -- usageId={}, actor={}, type={}, cost={}",
                usage.id(), usage.actorUserId(), type, cost);
            return;
        }

        // 2) APPLY THE EFFECT.
        if (usage.type().isSabotage() || usage.type().isRepick()) {
            bus.handle(new SetPredictionByPowerUp(
                usage.targetPredictionId(),
                usage.newPayloadJson(),
                usage.actorUserId()
            ));
        } else if (usage.type().isPaidPlace()) {
            // Repesca: CREATE the forgotten pick into the locked jornada. The
            // targetPredictionId is the new aggregate id minted at request time
            // (stable → idempotent re-fire); placeType/placeMatchId locate the slot.
            bus.handle(new PlacePredictionByPowerUp(
                usage.targetPredictionId(),
                usage.actorUserId(),
                usage.leagueId(),
                usage.placeType(),
                usage.placeMatchId(),
                usage.newPayloadJson()
            ));
        }
        // shield / double_or_nothing / spy: the usage row IS the effect (the
        // protection, the ×2 stake flag, or the per-actor reveal). No mutation.

        usage.markApplied();
        usages.save(usage);

        log.info("[powerup] applied -- usageId={}, actor={}, type={}, target={}, cost={}",
            usage.id(), usage.actorUserId(), type, usage.targetPredictionId(), cost);
    }

    private String reasonFor(String type) {
        return switch (type) {
            case app.sabios.core.powerup.domain.model.PowerUpType.SABOTAGE          -> CoinReason.POWERUP_SABOTAGE;
            case app.sabios.core.powerup.domain.model.PowerUpType.SHIELD            -> CoinReason.POWERUP_SHIELD;
            case app.sabios.core.powerup.domain.model.PowerUpType.REPICK            -> CoinReason.POWERUP_REPICK;
            // paid_place (repesca) bills under the repick reason — same paid lock-bypass.
            case app.sabios.core.powerup.domain.model.PowerUpType.PAID_PLACE        -> CoinReason.POWERUP_REPICK;
            case app.sabios.core.powerup.domain.model.PowerUpType.DOUBLE_OR_NOTHING -> CoinReason.POWERUP_DOUBLE_OR_NOTHING;
            case app.sabios.core.powerup.domain.model.PowerUpType.SPY               -> CoinReason.POWERUP_SPY;
            default -> throw new IllegalArgumentException("No coin reason for power-up type: " + type);
        };
    }
}
