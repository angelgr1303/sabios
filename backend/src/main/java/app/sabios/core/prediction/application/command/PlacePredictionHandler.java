package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.UpdatePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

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
    private final TeamRepository teamRepository;

    public PlacePredictionHandler(
        PredictionRepository repository,
        MatchRepository matchRepository,
        TeamRepository teamRepository
    ) {
        this.repository = repository;
        this.matchRepository = matchRepository;
        this.teamRepository = teamRepository;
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
            // Per-group bets (1º/2º/3º) close with that group's first fixture.
            if (command.targetId() != null && groupStarted(command.targetId())) {
                throw new IllegalStateException("Group predictions are locked once the group starts.");
            }
        } else if (!MATCH_BOUND_TYPES.contains(command.type()) && tournamentStarted()) {
            // Global bets (champion, pichichi, …) close when the opening match
            // kicks off. Existing rows are already locked then, so this only
            // guards brand-new rows the lock command never touched.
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
     * True once any fixture has kicked off — i.e. it is live, finished, or a
     * still-scheduled match whose kickoff time has already passed (the brief
     * window before the ingestion scheduler flips it to {@code live}).
     * Postponed / cancelled fixtures don't count.
     */
    private boolean tournamentStarted() {
        LocalDateTime now = LocalDateTime.now();
        return matchRepository.all().stream().anyMatch(m -> kickedOff(m, now));
    }

    /**
     * True once the given group's first group-stage fixture has kicked off. A
     * match belongs to a group when either team carries that {@code groupKey}.
     */
    private boolean groupStarted(String group) {
        Set<String> teamIds = teamRepository.findByGroup(group).stream()
            .map(Team::id)
            .collect(Collectors.toSet());
        if (teamIds.isEmpty()) {
            return false;
        }
        LocalDateTime now = LocalDateTime.now();
        return matchRepository.all().stream().anyMatch(m ->
            m.stage() != null && m.stage().isGroup()
                && (teamIds.contains(m.homeTeamId()) || teamIds.contains(m.awayTeamId()))
                && kickedOff(m, now)
        );
    }

    /** A fixture has kicked off if it is live/finished, or scheduled past its kickoff. */
    private boolean kickedOff(Match m, LocalDateTime now) {
        return m.status().isLive()
            || m.status().isFinished()
            || (m.status().isScheduled() && m.kickoffAt() != null && !m.kickoffAt().isAfter(now));
    }
}
