package app.sabios.core.prediction.infrastructure.listener.sync;

import app.sabios.core.prediction.domain.command.ScorePredictionsForMatch;
import app.sabios.core.tournament.domain.event.match.MatchResolved;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Reacts to {@link MatchResolved} (admin attached cards / MOTM / goalscorers)
 * and (re)scores every match-level prediction for that match. Without this,
 * the {@code match_cards}, {@code match_mvp} and {@code match_scorer}
 * predictions would never be scored — that data only exists after the admin
 * resolves the match, which happens well after {@code MatchFinished} fired.
 */
@Component
public class OnMatchResolvedScorePredictionsSpringListener {

    private final CommandBus bus;

    public OnMatchResolvedScorePredictionsSpringListener(CommandBus bus) {
        this.bus = bus;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handle(SpringEvent<MatchResolved> event) {
        String matchId = event.getDomainEvent().command().id();
        bus.handle(new ScorePredictionsForMatch(matchId));
    }
}
