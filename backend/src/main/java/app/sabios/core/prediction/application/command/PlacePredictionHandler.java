package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeagueReopenState;
import app.sabios.core.prediction.application.PredictionStartGate;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpdatePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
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

    private static final Set<String> MATCH_BOUND_TYPES = Set.of("match_exact", "match_mvp", "match_cards", "match_scorer");
    private static final Set<String> GROUP_TYPES = Set.of("group_winner", "group_third");

    private final PredictionRepository repository;
    private final MatchRepository matchRepository;
    private final PredictionStartGate startGate;
    private final LeagueReopenState reopenState;

    public PlacePredictionHandler(
        PredictionRepository repository,
        MatchRepository matchRepository,
        PredictionStartGate startGate,
        LeagueReopenState reopenState
    ) {
        this.repository = repository;
        this.matchRepository = matchRepository;
        this.startGate = startGate;
        this.reopenState = reopenState;
    }

    @Override
    public Object handle(PlacePrediction command) {
        if (MATCH_BOUND_TYPES.contains(command.type()) && command.targetId() != null) {
            Optional<Match> maybeMatch = matchRepository.findBy(command.targetId());
            if (maybeMatch.isPresent()) {
                Match match = maybeMatch.get();
                if (match.kickoffAt() != null && match.kickoffAt().isBefore(LocalDateTime.now())) {
                    throw new IllegalStateException("Predictions are locked after kickoff.");
                }
            }
        } else if (GROUP_TYPES.contains(command.type())) {
            // Per-group bets (1º/2º/3º) close with that group's first fixture —
            // UNLESS this league's owner has explicitly reopened the groups scope.
            if (command.targetId() != null && groupLockedForLeague(command.leagueId(), command.targetId())) {
                throw new IllegalStateException("Group predictions are locked once the group starts.");
            }
        } else if (!MATCH_BOUND_TYPES.contains(command.type()) && globalLockedForLeague(command.leagueId())) {
            // Global bets (champion, pichichi, …) close when the opening match
            // kicks off. Existing rows are already locked then, so this only
            // guards brand-new rows the lock command never touched — UNLESS this
            // league's owner has explicitly reopened the globals scope.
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
    private boolean globalLockedForLeague(String leagueId) {
        return startGate.tournamentStarted() && !reopenState.globalsReopened(leagueId);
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
