package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.LeagueReopenState;
import app.sabios.core.prediction.application.ReopenScopeTypes;
import app.sabios.core.prediction.domain.command.LockMatchdayPredictions;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Fantasy-style jornada lock for club competitions (PD/CL). Locks every
 * prediction tied to a match in {@code (competitionCode, matchday)} together
 * with that competition's tournament-wide globals, so the whole matchday closes
 * at once when its first fixture kicks off.
 *
 * <p>Mirrors {@link LockTournamentPredictionsHandler} (globals + reopen-flag
 * handling) and {@link LockPredictionsForMatchHandler} (match-tied locking).
 * Idempotent — {@link Prediction#lock(Clock)} is a no-op once locked, so
 * re-firing on every subsequent kickoff of the same matchday is cheap.</p>
 *
 * <p>The World Cup never uses this command; its predictions lock per match / per
 * group / tournament-wide via the existing handlers, so WC behaviour is wholly
 * unchanged.</p>
 */
@Component
public class LockMatchdayPredictionsHandler implements CommandHandler<LockMatchdayPredictions> {

    private final PredictionRepository repository;
    private final MatchRepository matches;
    private final Clock clock;
    private final LeagueReopenState reopenState;
    private final LeagueCompetition leagueCompetition;

    public LockMatchdayPredictionsHandler(
        PredictionRepository repository,
        MatchRepository matches,
        Clock clock,
        LeagueReopenState reopenState,
        LeagueCompetition leagueCompetition
    ) {
        this.repository = repository;
        this.matches = matches;
        this.clock = clock;
        this.reopenState = reopenState;
        this.leagueCompetition = leagueCompetition;
    }

    @Override
    public Object handle(LockMatchdayPredictions command) {
        if (command.competitionCode() == null || command.matchday() == null || command.matchday().isBlank()) {
            return 0;
        }
        int locked = 0;
        locked += lockMatchTied(command.competitionCode(), command.matchday());
        locked += lockGlobals(command.competitionCode());
        return locked;
    }

    /**
     * Locks the per-match predictions ({@code match_exact}, {@code match_mvp},
     * {@code match_cards}, {@code match_scorer}, …) whose target match belongs to
     * the jornada. A prediction's {@code targetId} is its matchId, so we resolve
     * the matchIds of {@code (competitionCode, matchday)} and lock the rows that
     * point at any of them.
     */
    private int lockMatchTied(String competitionCode, String matchday) {
        Set<String> matchIds = matches.findByMatchday(matchday).stream()
            .filter(m -> competitionCode.equals(m.competitionCode()))
            .map(Match::id)
            .collect(Collectors.toSet());
        if (matchIds.isEmpty()) {
            return 0;
        }
        int newlyLocked = 0;
        for (String matchId : matchIds) {
            List<Prediction> predictions = repository.findByMatchIdAcrossLeagues(matchId);
            for (Prediction prediction : predictions) {
                if (prediction.isLocked()) {
                    continue;
                }
                prediction.lock(clock);
                repository.save(prediction);
                newlyLocked++;
            }
        }
        return newlyLocked;
    }

    /**
     * Locks this competition's tournament-wide globals. Mirrors
     * {@link LockTournamentPredictionsHandler}: skips already-locked rows and —
     * exactly like the tournament lock — skips ONLY leagues whose owner has
     * explicitly reopened the globals scope. Additionally scopes by the league's
     * competition so a PD jornada only closes PD leagues' globals and never
     * touches WC (or CL) leagues.
     */
    private int lockGlobals(String competitionCode) {
        int newlyLocked = 0;
        for (String type : ReopenScopeTypes.GLOBAL_TYPES) {
            List<Prediction> predictions = repository.findByType(type);
            for (Prediction prediction : predictions) {
                if (prediction.isLocked()) {
                    continue;
                }
                // Only globals of leagues bound to THIS competition.
                if (!competitionCode.equals(leagueCompetition.competitionCode(prediction.leagueId()))) {
                    continue;
                }
                // SAFETY: skip ONLY leagues whose owner explicitly reopened the
                // globals scope — every other league still locks normally.
                if (reopenState.globalsReopened(prediction.leagueId())) {
                    continue;
                }
                prediction.lock(clock);
                repository.save(prediction);
                newlyLocked++;
            }
        }
        return newlyLocked;
    }
}
