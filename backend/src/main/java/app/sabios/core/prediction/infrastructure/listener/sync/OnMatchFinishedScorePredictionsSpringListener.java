package app.sabios.core.prediction.infrastructure.listener.sync;

import app.sabios.core.prediction.domain.command.ScorePredictionsForMatch;
import app.sabios.core.tournament.domain.event.MatchFinished;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reacts to a {@link MatchFinished} and triggers scoring of every
 * {@code match_exact} prediction for that match.
 *
 * <p><strong>Forward-declaration note:</strong> {@link MatchFinished} is a
 * placeholder; the tournament agent ships the real event.
 */
@Component
public class OnMatchFinishedScorePredictionsSpringListener {

    private final CommandBus bus;

    public OnMatchFinishedScorePredictionsSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handle(SpringEvent<MatchFinished> event) {
        String matchId = event.getDomainEvent().matchId();
        bus.handle(new ScorePredictionsForMatch(matchId));
    }
}
