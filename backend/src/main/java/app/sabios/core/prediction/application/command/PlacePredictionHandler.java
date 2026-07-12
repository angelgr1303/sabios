package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.LeagueSeasonFinished;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.LeagueReopenState;
import app.sabios.core.prediction.application.MonthStartGate;
import app.sabios.core.prediction.application.PredictionStartGate;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpdatePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.service.PredictionTypeCatalog;
import app.sabios.core.prediction.domain.payload.FinalScorePayload;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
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

    private static final Set<String> MATCH_BOUND_TYPES = Set.of(
        "match_exact", "match_mvp", "match_cards", "match_scorer", "match_assister",
        "match_extra_time_winner", "match_penalty_winner"
    );
    private static final Set<String> GROUP_TYPES = Set.of("group_winner", "group_third");
    private static final String MONTH_MVP = "month_mvp";

    /** Per-match props that only make sense on knockout fixtures. */
    private static final Set<String> KNOCKOUT_ONLY_TYPES = Set.of(
        "match_extra_time_winner", "match_penalty_winner"
    );

    /**
     * Upper bound for any predicted goal count. A scoreline can never plausibly
     * exceed this; the cap exists to reject garbage/abuse payloads at the door
     * rather than letting an out-of-range number poison the scoring batch later
     * (a single un-deserializable {@code match_exact} payload used to abort
     * scoring for the whole match across every league).
     */
    private static final int MAX_GOALS = 30;

    private final PredictionRepository repository;
    private final MatchRepository matchRepository;
    private final PredictionStartGate startGate;
    private final LeagueReopenState reopenState;
    private final LeagueCompetition competition;
    private final LeagueSeasonFinished seasonState;
    private final MonthStartGate monthStartGate;
    private final PredictionPayloads payloads;

    public PlacePredictionHandler(
        PredictionRepository repository,
        MatchRepository matchRepository,
        PredictionStartGate startGate,
        LeagueReopenState reopenState,
        LeagueCompetition competition,
        LeagueSeasonFinished seasonState,
        MonthStartGate monthStartGate,
        PredictionPayloads payloads
    ) {
        this.repository = repository;
        this.matchRepository = matchRepository;
        this.startGate = startGate;
        this.reopenState = reopenState;
        this.competition = competition;
        this.seasonState = seasonState;
        this.monthStartGate = monthStartGate;
        this.payloads = payloads;
    }

    @Override
    public Object handle(PlacePrediction command) {
        // Temporada terminada → la liga es un archivo de solo consulta: la
        // gráfica y el histórico siguen visibles, pero nada se puede jugar.
        if (seasonState.finished(command.leagueId())) {
            throw new IllegalStateException("La temporada de esta liga ha terminado: la liga queda en modo consulta.");
        }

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

        validatePayload(command);
        if (MATCH_BOUND_TYPES.contains(command.type()) && command.targetId() != null) {
            Optional<Match> maybeMatch = matchRepository.findBy(command.targetId());
            if (maybeMatch.isPresent()) {
                Match match = maybeMatch.get();
                if (KNOCKOUT_ONLY_TYPES.contains(command.type()) && !match.stage().isKnockout()) {
                    throw new IllegalStateException("Extra-time / penalty predictions are only available on knockout matches.");
                }
                if (perMatchday) {
                    // PD/CL — fantasy lock: the whole jornada closes at its first
                    // kickoff, so individual matches stay editable until then.
                    if (startGate.matchdayStarted(code, match.matchday(), match.seasonId())) {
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
     * Rejects structurally invalid or out-of-range payloads before they are
     * ever stored. Predictions are persisted as raw JSON and only deserialized
     * at scoring time, so without this gate a malformed or absurd number (e.g.
     * {@code "homeGoals": 1e+308}) sails through placement and later throws when
     * scoring deserializes it — aborting the whole match's scoring batch.
     *
     * <p>For goal-bearing types we deserialize (which rejects values outside
     * {@code int} range) and bound-check; other types are deserialized purely to
     * confirm they are well-formed for their declared type.
     */
    private void validatePayload(PlacePrediction command) {
        if (command.payloadJson() == null || command.payloadJson().isBlank()) {
            return; // some non-match types carry no payload; leave as-is.
        }
        PredictionType type = PredictionType.of(command.type());
        Object payload;
        try {
            payload = payloads.deserialize(command.payloadJson(), type);
        } catch (RuntimeException e) {
            throw new IllegalStateException("Invalid prediction payload.");
        }
        if (payload instanceof MatchExactPayload p) {
            requireGoalInRange(p.homeGoals());
            requireGoalInRange(p.awayGoals());
        } else if (payload instanceof FinalScorePayload p) {
            requireGoalInRange(p.homeGoals());
            requireGoalInRange(p.awayGoals());
        }
    }

    private void requireGoalInRange(int goals) {
        if (goals < 0 || goals > MAX_GOALS) {
            throw new IllegalStateException("Predicted goals must be between 0 and " + MAX_GOALS + ".");
        }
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
