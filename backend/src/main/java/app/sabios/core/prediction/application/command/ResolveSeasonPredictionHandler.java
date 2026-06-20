package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeaguesForCompetition;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.ResolveSeasonPrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.payload.FinalScorePayload;
import app.sabios.core.prediction.domain.payload.LeagueTablePayload;
import app.sabios.core.prediction.domain.payload.LeagueTeamSetPayload;
import app.sabios.core.prediction.domain.payload.LeagueWinnerPayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Scores one season-long global slot {@code (type, targetId)} across every
 * league bound to a competition, using an admin-supplied correct answer.
 *
 * <p>Handles the club-competition globals that have no upstream feed:
 * {@code league_winner / league_runner_up / league_third} (single team),
 * {@code league_europa / league_conference / league_relegation} (team set),
 * {@code league_table} (ordered standings), and the season player props
 * {@code top_scorer} (Pichichi), {@code golden_glove} (Zamora),
 * {@code top_assister}, {@code coach_sacked} and {@code month_mvp}.
 *
 * <p><b>Idempotent</b>: {@link Prediction#markScored} rejects an unchanged
 * re-score, so re-running with the same answer is a no-op.
 *
 * <p><b>Poison-proof</b> (see the v0.1.44 scoring incident): the
 * admin-supplied correct payload is validated <em>once</em> up-front (a bad
 * answer aborts before touching any prediction), and each prediction is scored
 * in its own try/catch — a single crafted/malformed stored payload scores 0 and
 * never crashes the batch or bleeds across leagues.
 */
@Component
public class ResolveSeasonPredictionHandler implements CommandHandler<ResolveSeasonPrediction> {

    private static final Logger log = LoggerFactory.getLogger(ResolveSeasonPredictionHandler.class);

    private final PredictionRepository repository;
    private final ScoringService scoringService;
    private final PredictionPayloads payloads;
    private final LeaguesForCompetition leaguesForCompetition;
    private final Clock clock;

    public ResolveSeasonPredictionHandler(
        PredictionRepository repository,
        ScoringService scoringService,
        PredictionPayloads payloads,
        LeaguesForCompetition leaguesForCompetition,
        Clock clock
    ) {
        this.repository = repository;
        this.scoringService = scoringService;
        this.payloads = payloads;
        this.leaguesForCompetition = leaguesForCompetition;
        this.clock = clock;
    }

    @Override
    public Object handle(ResolveSeasonPrediction command) {
        String type = command.type();
        // 1) Validate the supplied type + correct payload up front (aborts cleanly
        //    on a bad answer, before any prediction is touched).
        PredictionType predictionType = PredictionType.of(type); // throws on unknown type
        CorrectAnswer answer = parseAnswer(predictionType, command.correctPayloadJson());

        // 2) Resolve the target leagues (club-competition only; never WC).
        List<String> leagueIds = leaguesForCompetition.leagueIdsFor(command.competitionCode());
        if (leagueIds.isEmpty()) {
            return 0;
        }

        // 3) Score every matching prediction, isolating each so one poison stored
        //    payload cannot crash the batch.
        List<Prediction> picks = repository.findByLeaguesAndTypeAndTarget(leagueIds, type, command.targetId());
        int scored = 0;
        for (Prediction pred : picks) {
            try {
                int points = score(pred, predictionType, answer);
                pred.markScored(points, clock);
                repository.save(pred);
                scored++;
            } catch (RuntimeException e) {
                // Poison / malformed stored payload: isolate and skip, score nothing.
                log.warn("Skipping season-prediction {} (type={}, target={}): {}",
                    pred.id(), type, command.targetId(), e.getMessage());
            }
        }
        return scored;
    }

    private int score(Prediction pred, PredictionType type, CorrectAnswer answer) {
        if (type.isLeagueWinner())     return scoringService.scoreLeagueSinglePosition(pred, ScoringService.K_LEAGUE_WINNER, answer.teamId);
        if (type.isLeagueRunnerUp())   return scoringService.scoreLeagueSinglePosition(pred, ScoringService.K_LEAGUE_RUNNER_UP, answer.teamId);
        if (type.isLeagueThird())      return scoringService.scoreLeagueSinglePosition(pred, ScoringService.K_LEAGUE_THIRD, answer.teamId);
        if (type.isLeagueEuropa())     return scoringService.scoreLeagueTeamSet(pred, ScoringService.K_LEAGUE_EUROPA_PER_TEAM, answer.teamIds);
        if (type.isLeagueConference()) return scoringService.scoreLeagueTeamSet(pred, ScoringService.K_LEAGUE_CONFERENCE_PER_TEAM, answer.teamIds);
        if (type.isLeagueRelegation()) return scoringService.scoreLeagueTeamSet(pred, ScoringService.K_LEAGUE_RELEGATION_PER_TEAM, answer.teamIds);
        if (type.isLeagueTable())      return scoringService.scoreLeagueTable(pred, answer.orderedTeamIds);
        if (type.isTopScorer())        return scoringService.scoreTopScorer(pred, answer.playerId);
        if (type.isGoldenGlove())      return scoringService.scoreGoldenGlove(pred, answer.playerId);
        if (type.isTopAssister())      return scoringService.scoreTopAssister(pred, answer.playerId);
        if (type.isCoachSacked())      return scoringService.scoreCoachSacked(pred, answer.teamId);
        if (type.isMonthMvp())         return scoringService.scoreMonthMvp(pred, answer.playerId);
        // Champions-only cup-final globals (also valid for any future club_ko).
        if (type.isMvp())              return scoringService.scoreMvp(pred, answer.playerId);
        if (type.isSemifinalists())    return scoringService.scoreSemifinalists(pred, answer.teamIds);
        if (type.isFinalScore())       return scoringService.scoreFinalScore(pred, answer.finalHomeGoals, answer.finalAwayGoals);
        throw new IllegalArgumentException("Type not resolvable as a season prediction: " + type.value());
    }

    private CorrectAnswer parseAnswer(PredictionType type, String correctPayloadJson) {
        if (correctPayloadJson == null || correctPayloadJson.isBlank()) {
            throw new IllegalArgumentException("correctPayloadJson is required");
        }
        CorrectAnswer a = new CorrectAnswer();
        if (type.isLeagueWinner() || type.isLeagueRunnerUp() || type.isLeagueThird() || type.isCoachSacked()) {
            LeagueWinnerPayload p = (LeagueWinnerPayload) payloads.deserialize(correctPayloadJson, type);
            requireNonBlank(p.teamId(), "teamId");
            a.teamId = p.teamId();
        } else if (type.isLeagueEuropa() || type.isLeagueConference() || type.isLeagueRelegation()
                   || type.isSemifinalists()) {
            // All multi-team sets: { teamIds:[...] }. Semifinalists reuses the
            // same shape (the 4 semi-finalist teams, order-independent).
            LeagueTeamSetPayload p = (LeagueTeamSetPayload) payloads.deserialize(correctPayloadJson, type);
            requireNonEmpty(p.teamIds(), "teamIds");
            a.teamIds = new HashSet<>(p.teamIds());
        } else if (type.isLeagueTable()) {
            LeagueTablePayload p = (LeagueTablePayload) payloads.deserialize(correctPayloadJson, type);
            requireNonEmpty(p.teamIds(), "teamIds");
            a.orderedTeamIds = p.teamIds();
        } else if (type.isTopScorer() || type.isGoldenGlove() || type.isTopAssister()
                   || type.isMonthMvp() || type.isMvp()) {
            // All single-player awards: { playerId }. mvp = UEFA Player of the Season.
            TopScorerPayload p = (TopScorerPayload) payloads.deserialize(correctPayloadJson, type);
            requireNonBlank(p.playerId(), "playerId");
            a.playerId = p.playerId();
        } else if (type.isFinalScore()) {
            FinalScorePayload p = (FinalScorePayload) payloads.deserialize(correctPayloadJson, type);
            a.finalHomeGoals = p.homeGoals();
            a.finalAwayGoals = p.awayGoals();
        } else {
            throw new IllegalArgumentException("Type not resolvable as a season prediction: " + type.value());
        }
        return a;
    }

    private static void requireNonBlank(String v, String field) {
        if (v == null || v.isBlank()) {
            throw new IllegalArgumentException("correct payload " + field + " is required");
        }
    }

    private static void requireNonEmpty(List<String> v, String field) {
        if (v == null || v.isEmpty()) {
            throw new IllegalArgumentException("correct payload " + field + " is required");
        }
    }

    /** Parsed + validated correct answer for whichever season type is being resolved. */
    private static final class CorrectAnswer {
        String teamId;
        String playerId;
        Set<String> teamIds;
        List<String> orderedTeamIds;
        int finalHomeGoals;
        int finalAwayGoals;
    }
}
