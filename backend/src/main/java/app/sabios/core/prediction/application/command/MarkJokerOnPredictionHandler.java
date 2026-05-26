package app.sabios.core.prediction.application.command;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.prediction.domain.command.MarkJokerOnPrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainException;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Toggles the joker flag on a single prediction.
 *
 * <p>If the prediction is already a joker, clears it. Otherwise, sets it
 * after verifying the matchday joker limit has not been reached.
 * PRO leagues allow 1 joker per matchday; PLATINUM leagues allow 2.</p>
 *
 * <p>Only PRO or PLATINUM leagues allow the joker multiplier. Free leagues
 * will be rejected with an {@link IllegalStateException}.</p>
 */
@Component
public class MarkJokerOnPredictionHandler implements CommandHandler<MarkJokerOnPrediction> {

    private final PredictionRepository repository;
    private final LeagueRepository leagueRepository;
    private final MatchRepository matchRepository;

    public MarkJokerOnPredictionHandler(PredictionRepository repository,
                                        LeagueRepository leagueRepository,
                                        MatchRepository matchRepository) {
        this.repository = repository;
        this.leagueRepository = leagueRepository;
        this.matchRepository = matchRepository;
    }

    @Override
    public Object handle(MarkJokerOnPrediction command) {
        League league = leagueRepository.find(command.leagueId());
        if (!league.tier().isPro() && !league.tier().isPlatinum()) {
            throw new IllegalStateException("Joker is only available for PRO or PLATINUM leagues.");
        }

        Prediction prediction = repository.find(command.predictionId());
        if (!prediction.userId().equals(command.userId()) || !prediction.leagueId().equals(command.leagueId())) {
            throw new JokerNotOwnedException(command.predictionId());
        }

        // Toggle: if already a joker, clear it
        if (prediction.isJoker()) {
            prediction.clearJoker();
            repository.save(prediction);
            return Map.of("joker", false);
        }

        // Setting joker — enforce matchday limit
        Match match = matchRepository.find(prediction.targetId());
        List<Match> matchdayMatches = matchRepository.findByMatchday(match.matchday());
        Set<String> matchdayMatchIds = matchdayMatches.stream()
                .map(Match::id)
                .collect(Collectors.toSet());

        List<Prediction> userPredictions = repository.findByUserAndLeague(command.userId(), command.leagueId());
        long jokerCount = userPredictions.stream()
                .filter(Prediction::isJoker)
                .filter(p -> matchdayMatchIds.contains(p.targetId()))
                .count();

        int limit = league.tier().isPlatinum() ? 2 : 1;
        if (jokerCount >= limit) {
            throw new JokerLimitReachedException(limit);
        }

        prediction.markJoker();
        repository.save(prediction);
        return Map.of("joker", true);
    }

    public static final class JokerNotOwnedException extends DomainException {
        public JokerNotOwnedException(String predictionId) {
            super("PREDICTION_NOT_OWNED",
                "Prediction is not owned by the requesting user or league: " + predictionId);
        }
    }

    public static final class JokerLimitReachedException extends DomainException {
        public JokerLimitReachedException(int limit) {
            super("JOKER_LIMIT_REACHED",
                "Ya has usado tu" + (limit > 1 ? "s" : "") + " joker" + (limit > 1 ? "s" : "")
                    + " en esta jornada. Quita uno primero.");
        }
    }
}
