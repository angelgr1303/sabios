package app.sabios.core.league.infrastructure;

import app.sabios.core.league.application.SeasonStartState;
import app.sabios.core.prediction.application.PredictionStartGate;
import org.springframework.stereotype.Component;

/**
 * Backs {@link SeasonStartState} with the shared {@link PredictionStartGate}.
 * Lives in league infrastructure because the league context owns the port and
 * consumes prediction here — the dependency direction stays league → prediction.
 *
 * <p>Fail-closed: any error determining the start state is treated as
 * "started", so a pre-start-only setting can never be reopened by a glitch.</p>
 */
@Component
public class SeasonStartStateAdapter implements SeasonStartState {

    private final PredictionStartGate startGate;

    public SeasonStartStateAdapter(PredictionStartGate startGate) {
        this.startGate = startGate;
    }

    @Override
    public boolean started(String competitionCode) {
        try {
            return startGate.competitionStarted(competitionCode);
        } catch (RuntimeException ex) {
            return true;
        }
    }
}
