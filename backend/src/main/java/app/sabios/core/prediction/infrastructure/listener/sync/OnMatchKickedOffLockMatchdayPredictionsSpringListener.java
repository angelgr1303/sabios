package app.sabios.core.prediction.infrastructure.listener.sync;

import app.sabios.core.prediction.domain.command.LockMatchdayPredictions;
import app.sabios.core.tournament.domain.event.match.MatchKickedOff;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.tournament.CompetitionFormat;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Fantasy-style jornada lock for club competitions. Reacts to {@link MatchKickedOff}
 * and, when the kicked-off match belongs to a competition whose
 * {@link CompetitionFormat#locksPerMatchday()} is true (PD/CL), closes the whole
 * jornada — every prediction tied to a match in that {@code (competitionCode,
 * matchday)} plus the competition's globals — via {@link LockMatchdayPredictions}.
 *
 * <p>World Cup matches ({@code wc_groups_ko}) are ignored here: their predictions
 * lock per match / per group / tournament-wide through
 * {@link OnMatchKickedOffLockMatchPredictionsSpringListener}, so WC behaviour is
 * byte-for-byte unchanged.</p>
 *
 * <p>The command is dispatched in a fresh {@code REQUIRES_NEW} transaction
 * {@code AFTER_COMMIT}, mirroring {@link OnLeagueDeletedWipePredictionsSpringListener},
 * and is idempotent, so re-firing on every subsequent kickoff of the same
 * matchday is cheap and safe.</p>
 */
@Component
public class OnMatchKickedOffLockMatchdayPredictionsSpringListener {

    private final CommandBus bus;
    private final MatchRepository matches;

    public OnMatchKickedOffLockMatchdayPredictionsSpringListener(CommandBus bus, MatchRepository matches) {
        this.bus = bus;
        this.matches = matches;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void handle(SpringEvent<MatchKickedOff> event) {
        String matchId = event.getDomainEvent().command().id();
        Match match = matches.findBy(matchId).orElse(null);
        if (match == null) {
            return;
        }
        String competitionCode = match.competitionCode();
        // Only club competitions (PD/CL) lock per jornada. WC (and any unknown
        // code) maps to wc_groups_ko → locksPerMatchday() false → no-op, leaving
        // the existing per-match listener fully in charge of WC.
        if (!CompetitionFormat.forCompetitionCode(competitionCode).locksPerMatchday()) {
            return;
        }
        bus.handle(new LockMatchdayPredictions(competitionCode, match.matchday()));
    }
}
