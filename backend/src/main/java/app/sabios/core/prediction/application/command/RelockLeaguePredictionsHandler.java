package app.sabios.core.prediction.application.command;

import app.sabios.core.league.domain.model.LeagueReopenScope;
import app.sabios.core.prediction.application.PredictionStartGate;
import app.sabios.core.prediction.application.ReopenScopeTypes;
import app.sabios.core.prediction.domain.command.RelockLeaguePredictions;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;

/**
 * Re-closes a single league's predictions for a reopen scope. Fired when an
 * owner turns a previously reopened scope back off.
 *
 * <p>SAFETY — only re-lock rows whose start condition has actually been reached,
 * mirroring the lock/guard paths. A relock must never lock a prediction that was
 * never due: a group whose first fixture hasn't kicked off (Groups B–L while
 * only A is live), or any global before the tournament starts, stays UNLOCKED.
 * Otherwise toggling reopen on/off would prematurely close still-open picks.</p>
 *
 * <p>Scoped strictly to {@code command.leagueId()}. Idempotent:
 * {@link Prediction#lock(Clock)} no-ops on rows that are already locked.</p>
 */
@Component
public class RelockLeaguePredictionsHandler implements CommandHandler<RelockLeaguePredictions> {

    private final PredictionRepository repository;
    private final PredictionStartGate startGate;
    private final Clock clock;

    public RelockLeaguePredictionsHandler(
        PredictionRepository repository,
        PredictionStartGate startGate,
        Clock clock
    ) {
        this.repository = repository;
        this.startGate = startGate;
        this.clock = clock;
    }

    @Override
    public Object handle(RelockLeaguePredictions command) {
        List<String> types = ReopenScopeTypes.forScope(command.scope());
        // Globals share a single start condition (the tournament opening match);
        // groups start per-group, so each row is gated on its own targetId.
        boolean isGroups = LeagueReopenScope.GROUPS.equals(command.scope());
        boolean tournamentStarted = !isGroups && startGate.tournamentStarted();

        int relocked = 0;
        for (Prediction prediction : repository.findByLeagueAndTypes(command.leagueId(), types)) {
            if (prediction.isLocked()) {
                continue;
            }
            boolean started = isGroups
                ? startGate.groupStarted(prediction.targetId())
                : tournamentStarted;
            if (!started) {
                continue; // never due — leave it open.
            }
            prediction.lock(clock);
            repository.save(prediction);
            relocked++;
        }
        return relocked;
    }
}
