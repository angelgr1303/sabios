package app.sabios.core.prediction.command;

import app.sabios.core.prediction.application.LeaguesForCompetition;
import app.sabios.core.prediction.application.command.ScoreTournamentGlobalsHandler;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.scoring.ResolvedTournamentResult;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.application.scoring.TournamentResultProvider;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.ScoreTournamentGlobals;
import app.sabios.core.prediction.domain.command.UpsertScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.core.prediction.domain.payload.FinalMatchupPayload;
import app.sabios.core.prediction.domain.payload.SemifinalistsPayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
import app.sabios.core.prediction.domain.payload.TournamentWinnerPayload;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit tests for {@link ScoreTournamentGlobalsHandler}: verifies that each
 * global prediction type is (re)scored from the resolved result, that a type
 * whose truth value is absent is skipped (not zeroed), that only WC-bound
 * leagues are touched, and that re-running is idempotent.
 */
class ScoreTournamentGlobalsHandlerTest {

    private static final List<String> WC_LEAGUES = List.of("league1");

    private PredictionRepository repository;
    private TournamentResultProvider resultProvider;
    private LeaguesForCompetition leaguesForCompetition;
    private ScoringService scoringService;
    private ScoreTournamentGlobalsHandler handler;
    private PredictionPayloads payloads;

    @BeforeEach
    void setUp() {
        repository = mock(PredictionRepository.class);
        resultProvider = mock(TournamentResultProvider.class);
        leaguesForCompetition = mock(LeaguesForCompetition.class);
        when(leaguesForCompetition.leagueIdsFor("WC")).thenReturn(WC_LEAGUES);
        payloads = new PredictionPayloads(new ObjectMapper());

        ScoringRuleRepository rules = mock(ScoringRuleRepository.class);
        when(rules.all()).thenReturn(List.of(
            rule(ScoringService.K_TOURNAMENT_WINNER, 25),
            rule(ScoringService.K_MVP, 15),
            rule(ScoringService.K_FINAL_MATCHUP_MATCH, 15),
            rule(ScoringService.K_SEMIFINALIST_CORRECT, 4),
            rule(ScoringService.K_JOKER_MULTIPLIER, 2)
        ));
        LeagueScoringRuleRepository leagueRules = mock(LeagueScoringRuleRepository.class);
        when(leagueRules.findByLeagueAndKey(anyString(), anyString())).thenReturn(Optional.empty());

        scoringService = new ScoringService(rules, leagueRules, payloads,
            app.sabios.core.prediction.scoring.TestStakeMultiplierProvider.absent(),
            app.sabios.core.prediction.scoring.TestPlayerPositionProvider.absent());
        scoringService.refresh();

        Clock clock = Clock.fixed(Instant.parse("2026-07-19T20:00:00Z"), ZoneOffset.UTC);
        handler = new ScoreTournamentGlobalsHandler(
            repository, scoringService, resultProvider, leaguesForCompetition, clock);

        // By default every type resolves to no predictions unless a test stubs it.
        when(repository.findByLeaguesAndTypeAndTarget(anyCollection(), anyString(), any()))
            .thenReturn(List.of());
    }

    /** Stubs the WC-scoped lookup for one global type (globals carry a null targetId). */
    private void givenPredictions(String type, Prediction... preds) {
        when(repository.findByLeaguesAndTypeAndTarget(WC_LEAGUES, type, null))
            .thenReturn(List.of(preds));
    }

    @Test
    void scores_semifinalists_two_of_four_correct_as_8() {
        Prediction sf = semifinalistsPrediction(List.of("arg", "fra", "bra", "esp"));
        givenPredictions(PredictionType.SEMIFINALISTS, sf);
        when(resultProvider.resolve()).thenReturn(result()
            .semifinalists(Set.of("arg", "fra", "mar", "ned")).build());

        Object scored = handler.handle(new ScoreTournamentGlobals());

        assertThat(sf.pointsAwarded()).isEqualTo(8);   // 2 hits × 4
        assertThat(sf.scoredAt()).isNotNull();
        verify(repository).save(sf);
        assertThat((int) scored).isEqualTo(1);
    }

    @Test
    void scores_winner_finalists_and_mvp_together() {
        Prediction winner = tournamentWinnerPrediction("arg");
        Prediction finalists = finalMatchupPrediction("arg", "fra");
        Prediction mvp = playerPickPrediction(PredictionType.MVP, "messi");
        givenPredictions(PredictionType.TOURNAMENT_WINNER, winner);
        givenPredictions(PredictionType.FINAL_MATCHUP, finalists);
        givenPredictions(PredictionType.MVP, mvp);
        when(resultProvider.resolve()).thenReturn(result()
            .winnerTeamId("arg")
            .finalists(Set.of("fra", "arg"))
            .mvpPlayerId("messi")
            .build());

        handler.handle(new ScoreTournamentGlobals());

        assertThat(winner.pointsAwarded()).isEqualTo(25);
        assertThat(finalists.pointsAwarded()).isEqualTo(15);
        assertThat(mvp.pointsAwarded()).isEqualTo(15);
    }

    @Test
    void wrong_pick_is_scored_zero_not_left_pending() {
        Prediction winner = tournamentWinnerPrediction("bra");   // actual winner is arg
        givenPredictions(PredictionType.TOURNAMENT_WINNER, winner);
        when(resultProvider.resolve()).thenReturn(result().winnerTeamId("arg").build());

        handler.handle(new ScoreTournamentGlobals());

        assertThat(winner.pointsAwarded()).isZero();
        assertThat(winner.scoredAt()).isNotNull();               // scored as a miss, not left unresolved
        verify(repository).save(winner);
    }

    @Test
    void type_with_absent_truth_is_skipped_entirely() {
        Prediction winner = tournamentWinnerPrediction("arg");
        givenPredictions(PredictionType.TOURNAMENT_WINNER, winner);
        when(resultProvider.resolve()).thenReturn(result().build()); // winnerTeamId null

        Object scored = handler.handle(new ScoreTournamentGlobals());

        assertThat(winner.scoredAt()).isNull();
        verify(repository, never())
            .findByLeaguesAndTypeAndTarget(WC_LEAGUES, PredictionType.TOURNAMENT_WINNER, null);
        verify(repository, never()).save(winner);
        assertThat((int) scored).isZero();
    }

    @Test
    void without_wc_leagues_nothing_is_scored_even_with_truth_available() {
        // Club-only install: PD/CL leagues share types like top_scorer, but the
        // WC pass must never touch them (their truth is another competition's).
        when(leaguesForCompetition.leagueIdsFor("WC")).thenReturn(List.of());
        when(resultProvider.resolve()).thenReturn(result().winnerTeamId("arg").build());

        Object scored = handler.handle(new ScoreTournamentGlobals());

        assertThat((int) scored).isZero();
        verify(repository, never()).findByLeaguesAndTypeAndTarget(anyCollection(), anyString(), any());
    }

    @Test
    void rerun_is_idempotent() {
        Prediction winner = tournamentWinnerPrediction("arg");
        givenPredictions(PredictionType.TOURNAMENT_WINNER, winner);
        when(resultProvider.resolve()).thenReturn(result().winnerTeamId("arg").build());

        handler.handle(new ScoreTournamentGlobals());
        var firstScoredAt = winner.scoredAt();
        handler.handle(new ScoreTournamentGlobals());

        assertThat(winner.pointsAwarded()).isEqualTo(25);
        assertThat(winner.scoredAt()).isEqualTo(firstScoredAt); // markScored no-op on unchanged points
    }

    // --- helpers --------------------------------------------------------------

    private Prediction tournamentWinnerPrediction(String teamId) {
        String json = payloads.serialize(new TournamentWinnerPayload(teamId));
        return prediction(PredictionType.TOURNAMENT_WINNER, "p-tw-" + teamId, json);
    }

    private Prediction finalMatchupPrediction(String a, String b) {
        String json = payloads.serialize(new FinalMatchupPayload(a, b));
        return prediction(PredictionType.FINAL_MATCHUP, "p-fm-" + a + b, json);
    }

    private Prediction semifinalistsPrediction(List<String> teamIds) {
        String json = payloads.serialize(new SemifinalistsPayload(teamIds));
        return prediction(PredictionType.SEMIFINALISTS, "p-sf-" + String.join("_", teamIds), json);
    }

    private Prediction playerPickPrediction(String type, String playerId) {
        String json = payloads.serialize(new TopScorerPayload(playerId));
        return prediction(type, "p-" + type + "-" + playerId, json);
    }

    private Prediction prediction(String type, String id, String json) {
        return new Prediction(new PlacePrediction(id, "user1", "league1", type, null, json, false));
    }

    private static ScoringRule rule(String key, int points) {
        return new ScoringRule(new UpsertScoringRule(UUID.randomUUID().toString(), key, points));
    }

    private static ResultBuilder result() {
        return new ResultBuilder();
    }

    /** Fluent builder for {@link ResolvedTournamentResult} with all-null defaults. */
    private static final class ResultBuilder {
        private String winnerTeamId;
        private Set<String> finalists;
        private Set<String> semifinalists;
        private Integer finalHomeGoals;
        private Integer finalAwayGoals;
        private String topScorerPlayerId;
        private String topScorerTeamId;
        private String topAssisterPlayerId;
        private String mvpPlayerId;
        private String goldenGlovePlayerId;
        private String silverBallPlayerId;
        private String bestYoungPlayerId;
        private String thirdPlaceTeamId;

        ResultBuilder winnerTeamId(String v) { this.winnerTeamId = v; return this; }
        ResultBuilder finalists(Set<String> v) { this.finalists = v; return this; }
        ResultBuilder semifinalists(Set<String> v) { this.semifinalists = v; return this; }
        ResultBuilder mvpPlayerId(String v) { this.mvpPlayerId = v; return this; }

        ResolvedTournamentResult build() {
            return new ResolvedTournamentResult(
                winnerTeamId, finalists, semifinalists, finalHomeGoals, finalAwayGoals,
                topScorerPlayerId, topScorerTeamId, topAssisterPlayerId,
                mvpPlayerId, goldenGlovePlayerId, silverBallPlayerId, bestYoungPlayerId, thirdPlaceTeamId
            );
        }
    }
}
