package app.sabios.core.prediction.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Published once when <em>every</em> match of {@code (competitionCode, matchday)}
 * has finished and had its predictions scored. Emitted at the tail of
 * {@code ScorePredictionsForMatchHandler} after the just-scored match completed
 * its matchday.
 *
 * <p>Consumed by the wallet bounded context to award the per-matchday coin
 * placement bonus and the prediction streak. Idempotency is the consumer's
 * responsibility (a ledger {@code ref_id}), not this event's — a matchday may
 * legitimately re-fire after an admin score correction.
 */
public class MatchdayScored extends DomainEvent<Command> {

    private final String competitionCode;
    private final String matchday;

    public MatchdayScored() {
        super();
        this.competitionCode = null;
        this.matchday = null;
    }

    public MatchdayScored(String competitionCode, String matchday) {
        super();
        this.competitionCode = competitionCode;
        this.matchday = matchday;
    }

    public String competitionCode() { return competitionCode; }
    public String matchday()        { return matchday; }
}
