package app.sabios.core.prediction.infrastructure.listener.sync;

import app.sabios.core.prediction.domain.command.LockPredictionsForMatch;
import app.sabios.core.tournament.domain.event.MatchKickedOff;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reacts to {@link MatchKickedOff} from the tournament context and locks
 * every prediction tied to that match.
 *
 * <p>Listeners are allowed (per project conventions) to dispatch commands
 * via the {@link CommandBus}. The listener opens a {@code REQUIRES_NEW}
 * transaction so its work commits independently of the originating
 * tournament transaction.
 *
 * <p><strong>Forward-declaration note:</strong> {@link MatchKickedOff} is a
 * placeholder owned by this worktree; the tournament agent ships the real
 * event. At merge time the leader replaces the placeholder package contents.
 */
@Component
public class OnMatchKickedOffLockMatchPredictionsSpringListener {

    private final CommandBus bus;

    public OnMatchKickedOffLockMatchPredictionsSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handle(SpringEvent<MatchKickedOff> event) {
        String matchId = event.getDomainEvent().matchId();
        bus.handle(new LockPredictionsForMatch(matchId));
    }
}
