package app.sabios.core.prediction.infrastructure.listener.sync;

import app.sabios.core.prediction.domain.command.LockPredictionsForMatch;
import app.sabios.core.tournament.domain.event.match.MatchKickedOff;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reacts to {@link MatchKickedOff} from the tournament context and locks
 * every prediction tied to that match.
 */
@Component
public class OnMatchKickedOffLockMatchPredictionsSpringListener {

    private final CommandBus bus;

    public OnMatchKickedOffLockMatchPredictionsSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handle(SpringEvent<MatchKickedOff> event) {
        String matchId = event.getDomainEvent().command().id();
        bus.handle(new LockPredictionsForMatch(matchId));
    }
}
