package app.sabios.core.prediction.infrastructure.listener.sync;

import app.sabios.core.league.domain.event.LeagueReopenChanged;
import app.sabios.core.prediction.domain.command.RelockLeaguePredictions;
import app.sabios.core.prediction.domain.command.UnlockLeaguePredictions;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reacts to a league owner flipping a reopen flag ({@link LeagueReopenChanged})
 * and brings the already-stored prediction rows in line with the new state:
 *
 * <ul>
 *   <li>{@code reopened == true}  → {@link UnlockLeaguePredictions} clears
 *       {@code lockedAt} for that league's scope, so members can edit again.</li>
 *   <li>{@code reopened == false} → {@link RelockLeaguePredictions} re-locks
 *       them, re-hiding others' picks.</li>
 * </ul>
 *
 * <p>Both commands are scoped to {@code event.leagueId()} only, so toggling one
 * league never affects another.</p>
 *
 * <p>A listener (not a handler) may call {@code bus.handle()} — same pattern as
 * {@link OnMatchKickedOffLockMatchPredictionsSpringListener}.</p>
 */
@Component
public class OnLeagueReopenChangedAdjustLocksSpringListener {

    private final CommandBus bus;

    public OnLeagueReopenChangedAdjustLocksSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handle(SpringEvent<LeagueReopenChanged> event) {
        LeagueReopenChanged domain = event.getDomainEvent();
        String leagueId = domain.leagueId();
        String scope = domain.scope();
        if (leagueId == null || scope == null) {
            return;
        }
        if (domain.reopened()) {
            bus.handle(new UnlockLeaguePredictions(leagueId, scope));
        } else {
            bus.handle(new RelockLeaguePredictions(leagueId, scope));
        }
    }
}
