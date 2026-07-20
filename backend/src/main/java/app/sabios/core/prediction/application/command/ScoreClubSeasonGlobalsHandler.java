package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeaguesForCompetition;
import app.sabios.core.prediction.application.LeaguesForCompetition.LeagueBinding;
import app.sabios.core.prediction.application.scoring.ClubSeasonResult;
import app.sabios.core.prediction.application.scoring.ClubSeasonResultProvider;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.ScoreClubSeasonGlobals;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.ToIntFunction;

/**
 * Scores the season-long club globals of every league bound to a competition
 * from that competition's resolved {@link ClubSeasonResult}. Idempotent — the
 * club counterpart of {@link ScoreTournamentGlobalsHandler}.
 *
 * <p>Leagues are grouped by their bound {@code seasonId} and each group is
 * scored against ITS season's truth, so an archived 26/27 league and a fresh
 * 27/28 league of the same competition never share outcomes. A type whose
 * truth value is not yet resolvable (e.g. the season is still running) is
 * skipped entirely — its predictions stay unscored rather than wrongly zeroed.
 *
 * <p>Auto-resolved here: the {@code league_*} final-table types, and for
 * Champions the cup outcomes (winner / runner-up / semifinalists / final
 * score) plus the competition-scoped {@code top_scorer} / {@code top_assister}.
 * NOT touched here (admin-entered via {@code ResolveSeasonPrediction}):
 * {@code golden_glove} (Zamora — no conceded-goals feed), {@code mvp} (jury),
 * {@code coach_sacked} and {@code month_mvp}.
 */
@Component
public class ScoreClubSeasonGlobalsHandler implements CommandHandler<ScoreClubSeasonGlobals> {

    private static final Logger log = LoggerFactory.getLogger(ScoreClubSeasonGlobalsHandler.class);

    private final PredictionRepository repository;
    private final ScoringService scoringService;
    private final ClubSeasonResultProvider resultProvider;
    private final LeaguesForCompetition leaguesForCompetition;
    private final Clock clock;

    public ScoreClubSeasonGlobalsHandler(
        PredictionRepository repository,
        ScoringService scoringService,
        ClubSeasonResultProvider resultProvider,
        LeaguesForCompetition leaguesForCompetition,
        Clock clock
    ) {
        this.repository = repository;
        this.scoringService = scoringService;
        this.resultProvider = resultProvider;
        this.leaguesForCompetition = leaguesForCompetition;
        this.clock = clock;
    }

    @Override
    public Object handle(ScoreClubSeasonGlobals command) {
        List<LeagueBinding> leagues = leaguesForCompetition.leaguesFor(command.competitionCode());
        if (leagues.isEmpty()) {
            return 0;
        }

        // Group leagues by bound season: one truth per (competition, season).
        // LinkedHashMap (not groupingBy) because a legacy null seasonId is a
        // valid key — it resolves over the whole competition, mirroring
        // LeagueSeasonState.
        Map<Integer, List<String>> bySeason = new LinkedHashMap<>();
        for (LeagueBinding binding : leagues) {
            bySeason.computeIfAbsent(binding.seasonId(), k -> new ArrayList<>()).add(binding.leagueId());
        }

        int scored = 0;
        for (Map.Entry<Integer, List<String>> entry : bySeason.entrySet()) {
            ClubSeasonResult r = resultProvider.resolve(command.competitionCode(), entry.getKey());
            scored += scoreSeason(entry.getValue(), r);
        }
        return scored;
    }

    private int scoreSeason(List<String> leagueIds, ClubSeasonResult r) {
        int scored = 0;

        // --- Final-table positions (league) / cup outcomes (league_ko) ---------
        scored += scoreType(leagueIds, PredictionType.LEAGUE_WINNER, r.winnerTeamId() != null,
            p -> scoringService.scoreLeagueSinglePosition(p, ScoringService.K_LEAGUE_WINNER, r.winnerTeamId()));
        scored += scoreType(leagueIds, PredictionType.LEAGUE_RUNNER_UP, r.runnerUpTeamId() != null,
            p -> scoringService.scoreLeagueSinglePosition(p, ScoringService.K_LEAGUE_RUNNER_UP, r.runnerUpTeamId()));
        scored += scoreType(leagueIds, PredictionType.LEAGUE_THIRD, r.thirdTeamId() != null,
            p -> scoringService.scoreLeagueSinglePosition(p, ScoringService.K_LEAGUE_THIRD, r.thirdTeamId()));
        scored += scoreType(leagueIds, PredictionType.LEAGUE_EUROPA, r.europaTeamIds() != null,
            p -> scoringService.scoreLeagueTeamSet(p, ScoringService.K_LEAGUE_EUROPA_PER_TEAM, r.europaTeamIds()));
        scored += scoreType(leagueIds, PredictionType.LEAGUE_CONFERENCE, r.conferenceTeamIds() != null,
            p -> scoringService.scoreLeagueTeamSet(p, ScoringService.K_LEAGUE_CONFERENCE_PER_TEAM, r.conferenceTeamIds()));
        scored += scoreType(leagueIds, PredictionType.LEAGUE_RELEGATION, r.relegationTeamIds() != null,
            p -> scoringService.scoreLeagueTeamSet(p, ScoringService.K_LEAGUE_RELEGATION_PER_TEAM, r.relegationTeamIds()));
        scored += scoreType(leagueIds, PredictionType.LEAGUE_TABLE, r.table() != null,
            p -> scoringService.scoreLeagueTable(p, r.table()));

        // --- Champions cup-shaped globals --------------------------------------
        scored += scoreType(leagueIds, PredictionType.SEMIFINALISTS, r.semifinalists() != null,
            p -> scoringService.scoreSemifinalists(p, r.semifinalists()));
        scored += scoreType(leagueIds, PredictionType.FINAL_SCORE,
            r.finalHomeGoals() != null && r.finalAwayGoals() != null,
            p -> scoringService.scoreFinalScore(p, r.finalHomeGoals(), r.finalAwayGoals()));

        // --- Competition-scoped player props ------------------------------------
        scored += scoreType(leagueIds, PredictionType.TOP_SCORER, r.topScorerPlayerId() != null,
            p -> scoringService.scoreTopScorer(p, r.topScorerPlayerId()));
        scored += scoreType(leagueIds, PredictionType.TOP_ASSISTER, r.topAssisterPlayerId() != null,
            p -> scoringService.scoreTopAssister(p, r.topAssisterPlayerId()));

        return scored;
    }

    /**
     * Scores every prediction of {@code type} in {@code leagueIds} using
     * {@code scorer}, but only if {@code truthAvailable}. Global slots carry a
     * null {@code targetId} (only month_mvp uses one, and it is admin-resolved).
     * Each prediction is isolated: a single corrupt payload is logged and
     * skipped without aborting the rest.
     */
    private int scoreType(List<String> leagueIds, String type, boolean truthAvailable,
                          ToIntFunction<Prediction> scorer) {
        if (!truthAvailable) {
            return 0;
        }
        List<Prediction> picks = repository.findByLeaguesAndTypeAndTarget(leagueIds, type, null);
        int scored = 0;
        for (Prediction pred : picks) {
            try {
                int points = scorer.applyAsInt(pred);
                pred.markScored(points, clock);
                repository.save(pred);
                scored++;
            } catch (RuntimeException e) {
                log.error("[scoring] skipped club season prediction {} (type={}, league={}): {}",
                    pred.id(), type, pred.leagueId(), e.getMessage());
            }
        }
        return scored;
    }
}
