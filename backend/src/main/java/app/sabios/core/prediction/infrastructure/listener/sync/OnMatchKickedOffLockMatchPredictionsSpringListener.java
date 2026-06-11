package app.sabios.core.prediction.infrastructure.listener.sync;

import app.sabios.core.prediction.domain.command.LockGroupPredictionsForMatch;
import app.sabios.core.prediction.domain.command.LockPredictionsForMatch;
import app.sabios.core.prediction.domain.command.LockTournamentPredictions;
import app.sabios.core.tournament.domain.event.match.MatchKickedOff;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reacts to {@link MatchKickedOff} from the tournament context and:
 * <ol>
 *   <li>locks every prediction tied to that match,</li>
 *   <li>locks all tournament-wide global predictions (champion, pichichi, …), and</li>
 *   <li>locks the per-group 1º/2º/3º bets for that match's group.</li>
 * </ol>
 *
 * <p>The global lock fires on the first match to kick off (the opening fixture);
 * the per-group lock closes each group's bets with that group's own first
 * fixture. Both commands are idempotent and only write rows they actually lock,
 * so re-firing on every subsequent kickoff is cheap and safe.</p>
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
        // The tournament has started — close all global bets.
        bus.handle(new LockTournamentPredictions());
        // Close this group's 1º/2º/3º bets (no-op for knockout matches).
        bus.handle(new LockGroupPredictionsForMatch(matchId));
    }
}
