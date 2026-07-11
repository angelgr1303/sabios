package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.LeagueReopenState;
import app.sabios.core.prediction.application.MonthStartGate;
import app.sabios.core.prediction.application.PredictionStartGate;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpdatePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.service.PredictionTypeCatalog;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.Set;

/**
 * Upsert handler. Loads any existing prediction in the
 * {@code (userId, leagueId, type, targetId)} slot — if found, applies an
 * {@link UpdatePrediction} (which respects the lock); otherwise creates a
 * brand-new aggregate.
 *
 * <p>Match-bound prediction types ({@code match_exact}, {@code match_mvp},
 * {@code match_cards}) are rejected after the match has kicked off.</p>
 */
@Component
public class PlacePredictionHandler implements CommandHandler<PlacePrediction> {

    private static final Set<String> MATCH_BOUND_TYPES = Set.of("match_exact", "match_mvp", "match_cards", "match_scorer", "match_assister");
    private static final Set<String> GROUP_TYPES = Set.of("group_winner", "group_third");
    private static final String MONTH_MVP = "month_mvp";

    private final PredictionRepository repository;
    private final MatchRepository matchRepository;
    private final PredictionStartGate startGate;
    private final LeagueReopenState reopenState;
    private final LeagueCompetition competition;
    private final MonthStartGate monthStartGate;
    private final PredictionPayloads payloads;

    public PlacePredictionHandler(
        PredictionRepository repository,
        MatchRepository matchRepository,
        PredictionStartGate startGate,
        LeagueReopenState reopenState,
        LeagueCompetition competition,
        MonthStartGate monthStartGate,
        PredictionPayloads payloads
    ) {
        this.repository = repository;
        this.matchRepository = matchRepository;
        this.startGate = startGate;
        this.reopenState = reopenState;
        this.competition = competition;
        this.monthStartGate = monthStartGate;
        this.payloads = payloads;
    }

    @Override
    public Object handle(PlacePrediction command) {
        // Competition context for this league (defaults to WC when unknown).
        String code = competition.competitionCode(command.leagueId());
        String format = competition.format(command.leagueId());
        boolean perMatchday = competition.locksPerMatchday(command.leagueId());

        // F1 — type gating: reject types this competition doesn't offer (e.g. a
        // LaLiga league can't place group_winner / semifinalists). WC offers the
        // full set, so World Cup behaviour is unchanged.
        if (!PredictionTypeCatalog.isAllowed(format, command.type())) {
            throw new IllegalStateException(
                "Prediction type '" + command.type() + "' is not available for this competition.");
        }

        // Defensa en profundidad (espejo de PaidPlaceAfterLockHandler): el
        // payload debe deserializar en su tipo — un JSON arbitrario o un
        // marcador fuera de rango se rechaza en el borde, no en el scoring.
        try {
            payloads.deserialize(command.payloadJson(), PredictionType.of(command.type()));
        } catch (RuntimeException e) {
            throw new IllegalStateException("Invalid prediction payload for type '" + command.type() + "'.");
        }

        if (MATCH_BOUND_TYPES.contains(command.type()) && command.targetId() != null) {
            Optional<Match> maybeMatch = matchRepository.findBy(command.targetId());
            if (maybeMatch.isPresent()) {
                Match match = maybeMatch.get();
                if (perMatchday) {
                    // PD/CL — fantasy lock: the whole jornada closes at its first
                    // kickoff, so individual matches stay editable until then.
                    if (startGate.matchdayStarted(code, match.matchday())) {
                        throw new IllegalStateException("Predictions are locked once the jornada starts.");
                    }
                } else if (match.kickoffAt() != null && match.kickoffAt().isBefore(LocalDateTime.now())) {
                    // WC — per-match lock (unchanged).
                    throw new IllegalStateException("Predictions are locked after kickoff.");
                }
            }
        } else if (GROUP_TYPES.contains(command.type())) {
            // Per-group bets (1º/2º/3º) close with that group's first fixture —
            // UNLESS this league's owner has explicitly reopened the groups scope.
            // Only reachable for WC (gated out for club competitions above).
            if (command.targetId() != null && groupLockedForLeague(command.leagueId(), command.targetId())) {
                throw new IllegalStateException("Group predictions are locked once the group starts.");
            }
        } else if (MONTH_MVP.equals(command.type())) {
            // MVP del mes — per-month lock: each month's pick targets "YYYY-MM"
            // and closes independently at the kickoff of that month's FIRST
            // (earliest) match in this competition, NOT at the competition's
            // opening match. So future months stay editable while the
            // current/past months lock one by one. (Deliberately excluded from
            // the global-lock branch below.)
            if (monthStartGate.monthLocked(code, command.targetId())) {
                throw new IllegalStateException("Month MVP predictions are locked once the month's first match kicks off.");
            }
        } else if (!MATCH_BOUND_TYPES.contains(command.type()) && globalLockedForLeague(command.leagueId(), code)) {
            // Global bets (champion, pichichi, …) close when the competition's
            // opening match kicks off. Existing rows are already locked then, so
            // this only guards brand-new rows the lock command never touched —
            // UNLESS this league's owner has explicitly reopened the globals scope.
            // NOTE: month_mvp is handled by its own per-month branch above and must
            // NOT fall through here.
            throw new IllegalStateException("Tournament predictions are locked after the tournament starts.");
        }

        Optional<Prediction> existing = repository.findByUserLeagueTypeTarget(
            command.userId(), command.leagueId(), command.type(), command.targetId()
        );
        if (existing.isPresent()) {
            Prediction prediction = existing.get();
            prediction.updatePayload(new UpdatePrediction(prediction.id(), command.payloadJson(), command.isJoker()));
            repository.save(prediction);
            return prediction.id();
        }
        Prediction prediction = new Prediction(command);
        repository.save(prediction);
        return prediction.id();
    }

    /**
     * Globals are locked for a league when the tournament has started AND the
     * league owner has NOT explicitly reopened the globals scope. Defaults to
     * locked: with {@code globalsReopened == false} (the default for every
     * existing league) this is exactly {@code tournamentStarted()}.
     */
    private boolean globalLockedForLeague(String leagueId, String competitionCode) {
        return startGate.competitionStarted(competitionCode) && !reopenState.globalsReopened(leagueId);
    }

    /**
     * A group is locked for a league when that group has started AND the league
     * owner has NOT explicitly reopened the groups scope. Defaults to locked:
     * with {@code groupsReopened == false} this is exactly
     * {@code groupStarted(group)}.
     */
    private boolean groupLockedForLeague(String leagueId, String group) {
        return startGate.groupStarted(group) && !reopenState.groupsReopened(leagueId);
    }
}
