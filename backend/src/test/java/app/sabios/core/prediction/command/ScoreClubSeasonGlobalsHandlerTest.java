package app.sabios.core.prediction.command;

import app.sabios.core.prediction.application.LeaguesForCompetition;
import app.sabios.core.prediction.application.LeaguesForCompetition.LeagueBinding;
import app.sabios.core.prediction.application.command.ScoreClubSeasonGlobalsHandler;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.application.scoring.ClubSeasonResult;
import app.sabios.core.prediction.application.scoring.ClubSeasonResultProvider;
import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.command.ScoreClubSeasonGlobals;
import app.sabios.core.prediction.domain.command.UpsertScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.core.prediction.domain.payload.LeagueTablePayload;
import app.sabios.core.prediction.domain.payload.LeagueTeamSetPayload;
import app.sabios.core.prediction.domain.payload.LeagueWinnerPayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit tests for {@link ScoreClubSeasonGlobalsHandler}: verifies that the
 * league_* season globals and the competition-scoped player props are scored
 * from the resolved season result, that an unresolvable truth (season still
 * running) skips its type entirely, that each league is scored against its OWN
 * bound season, and that the admin-only types are never touched.
 */
class ScoreClubSeasonGlobalsHandlerTest {

    private static final Integer SEASON = 2381;

    private PredictionRepository repository;
    private ClubSeasonResultProvider resultProvider;
    private LeaguesForCompetition leaguesForCompetition;
    private ScoringService scoringService;
    private ScoreClubSeasonGlobalsHandler handler;
    private PredictionPayloads payloads;

    @BeforeEach
    void setUp() {
        repository = mock(PredictionRepository.class);
        resultProvider = mock(ClubSeasonResultProvider.class);
        leaguesForCompetition = mock(LeaguesForCompetition.class);
        payloads = new PredictionPayloads(new ObjectMapper());

        ScoringRuleRepository rules = mock(ScoringRuleRepository.class);
        when(rules.all()).thenReturn(List.of(
            rule(ScoringService.K_LEAGUE_WINNER, 30),
            rule(ScoringService.K_LEAGUE_RUNNER_UP, 20),
            rule(ScoringService.K_LEAGUE_RELEGATION_PER_TEAM, 10),
            rule(ScoringService.K_LEAGUE_TABLE_PER_POSITION, 5),
            rule(ScoringService.K_TOP_SCORER, 20),
            rule(ScoringService.K_JOKER_MULTIPLIER, 2)
        ));
        LeagueScoringRuleRepository leagueRules = mock(LeagueScoringRuleRepository.class);
        when(leagueRules.findByLeagueAndKey(anyString(), anyString())).thenReturn(Optional.empty());

        scoringService = new ScoringService(rules, leagueRules, payloads,
            app.sabios.core.prediction.scoring.TestStakeMultiplierProvider.absent(),
            app.sabios.core.prediction.scoring.TestPlayerPositionProvider.absent());
        scoringService.refresh();

        Clock clock = Clock.fixed(Instant.parse("2027-05-30T20:00:00Z"), ZoneOffset.UTC);
        handler = new ScoreClubSeasonGlobalsHandler(
            repository, scoringService, resultProvider, leaguesForCompetition, clock);

        when(leaguesForCompetition.leaguesFor("PD"))
            .thenReturn(List.of(new LeagueBinding("liga1", SEASON)));
        when(resultProvider.resolve(anyString(), any())).thenReturn(ClubSeasonResult.empty());
        // By default every type resolves to no predictions unless a test stubs it.
        when(repository.findByLeaguesAndTypeAndTarget(anyCollection(), anyString(), any()))
            .thenReturn(List.of());
    }

    @Test
    void scores_winner_relegation_table_and_scoped_top_scorer_for_a_finished_season() {
        Prediction winner = teamPickPrediction(PredictionType.LEAGUE_WINNER, "bar");
        Prediction relegation = teamSetPrediction(PredictionType.LEAGUE_RELEGATION, List.of("val", "gra", "cel"));
        Prediction table = tablePrediction(List.of("bar", "rma", "atm", "val"));
        Prediction pichichi = playerPickPrediction(PredictionType.TOP_SCORER, "lewa");
        givenPredictions(PredictionType.LEAGUE_WINNER, winner);
        givenPredictions(PredictionType.LEAGUE_RELEGATION, relegation);
        givenPredictions(PredictionType.LEAGUE_TABLE, table);
        givenPredictions(PredictionType.TOP_SCORER, pichichi);
        when(resultProvider.resolve("PD", SEASON)).thenReturn(result()
            .winnerTeamId("bar")
            .relegationTeamIds(Set.of("val", "leg", "cel"))       // 2 of 3 predicted
            .table(List.of("bar", "rma", "val", "atm"))           // 2 exact positions
            .topScorerPlayerId("lewa")
            .build());

        Object scored = handler.handle(new ScoreClubSeasonGlobals("PD"));

        assertThat(winner.pointsAwarded()).isEqualTo(30);
        assertThat(relegation.pointsAwarded()).isEqualTo(20);     // 2 hits × 10
        assertThat(table.pointsAwarded()).isEqualTo(10);          // 2 exact × 5
        assertThat(pichichi.pointsAwarded()).isEqualTo(20);
        assertThat((int) scored).isEqualTo(4);
    }

    @Test
    void wrong_pick_is_scored_zero_not_left_pending() {
        Prediction winner = teamPickPrediction(PredictionType.LEAGUE_WINNER, "rma"); // actual is bar
        givenPredictions(PredictionType.LEAGUE_WINNER, winner);
        when(resultProvider.resolve("PD", SEASON)).thenReturn(result().winnerTeamId("bar").build());

        handler.handle(new ScoreClubSeasonGlobals("PD"));

        assertThat(winner.pointsAwarded()).isZero();
        assertThat(winner.scoredAt()).isNotNull();   // scored as a miss, not left unresolved
        verify(repository).save(winner);
    }

    @Test
    void unfinished_season_skips_every_type_leaving_predictions_unscored() {
        Prediction winner = teamPickPrediction(PredictionType.LEAGUE_WINNER, "bar");
        givenPredictions(PredictionType.LEAGUE_WINNER, winner);
        when(resultProvider.resolve("PD", SEASON)).thenReturn(ClubSeasonResult.empty());

        Object scored = handler.handle(new ScoreClubSeasonGlobals("PD"));

        assertThat((int) scored).isZero();
        assertThat(winner.scoredAt()).isNull();
        verify(repository, never()).save(any(Prediction.class));
    }

    @Test
    void each_league_is_scored_against_its_own_bound_season() {
        // liga1 plays the finished 26/27 season; liga2 is bound to the fresh
        // 27/28 one, whose truth is not resolvable yet.
        when(leaguesForCompetition.leaguesFor("PD")).thenReturn(List.of(
            new LeagueBinding("liga1", SEASON),
            new LeagueBinding("liga2", 2500)
        ));
        Prediction oldSeasonPick = teamPickPrediction(PredictionType.LEAGUE_WINNER, "bar");
        when(repository.findByLeaguesAndTypeAndTarget(List.of("liga1"), PredictionType.LEAGUE_WINNER, null))
            .thenReturn(List.of(oldSeasonPick));
        when(resultProvider.resolve("PD", SEASON)).thenReturn(result().winnerTeamId("bar").build());
        when(resultProvider.resolve("PD", 2500)).thenReturn(ClubSeasonResult.empty());

        Object scored = handler.handle(new ScoreClubSeasonGlobals("PD"));

        assertThat(oldSeasonPick.pointsAwarded()).isEqualTo(30);
        assertThat((int) scored).isEqualTo(1);
        // liga2's slots were never queried with liga1's truth.
        verify(repository, never())
            .findByLeaguesAndTypeAndTarget(List.of("liga2"), PredictionType.LEAGUE_WINNER, null);
    }

    @Test
    void admin_only_types_are_never_touched() {
        when(resultProvider.resolve("PD", SEASON)).thenReturn(result()
            .winnerTeamId("bar").topScorerPlayerId("lewa").build());

        handler.handle(new ScoreClubSeasonGlobals("PD"));

        // Zamora / coach sacked / MVP del mes stay on ResolveSeasonPrediction.
        verify(repository, never())
            .findByLeaguesAndTypeAndTarget(anyCollection(), eq(PredictionType.GOLDEN_GLOVE), any());
        verify(repository, never())
            .findByLeaguesAndTypeAndTarget(anyCollection(), eq(PredictionType.COACH_SACKED), any());
        verify(repository, never())
            .findByLeaguesAndTypeAndTarget(anyCollection(), eq(PredictionType.MONTH_MVP), any());
    }

    @Test
    void without_leagues_for_the_competition_nothing_runs() {
        when(leaguesForCompetition.leaguesFor("CL")).thenReturn(List.of());

        Object scored = handler.handle(new ScoreClubSeasonGlobals("CL"));

        assertThat((int) scored).isZero();
        verify(resultProvider, never()).resolve(anyString(), any());
    }

    @Test
    void rerun_is_idempotent() {
        Prediction winner = teamPickPrediction(PredictionType.LEAGUE_WINNER, "bar");
        givenPredictions(PredictionType.LEAGUE_WINNER, winner);
        when(resultProvider.resolve("PD", SEASON)).thenReturn(result().winnerTeamId("bar").build());

        handler.handle(new ScoreClubSeasonGlobals("PD"));
        var firstScoredAt = winner.scoredAt();
        handler.handle(new ScoreClubSeasonGlobals("PD"));

        assertThat(winner.pointsAwarded()).isEqualTo(30);
        assertThat(winner.scoredAt()).isEqualTo(firstScoredAt); // markScored no-op on unchanged points
    }

    // --- helpers --------------------------------------------------------------

    private void givenPredictions(String type, Prediction... preds) {
        when(repository.findByLeaguesAndTypeAndTarget(List.of("liga1"), type, null))
            .thenReturn(List.of(preds));
    }

    private Prediction teamPickPrediction(String type, String teamId) {
        String json = payloads.serialize(new LeagueWinnerPayload(teamId));
        return prediction(type, "p-" + type + "-" + teamId, json);
    }

    private Prediction teamSetPrediction(String type, List<String> teamIds) {
        String json = payloads.serialize(new LeagueTeamSetPayload(teamIds));
        return prediction(type, "p-" + type, json);
    }

    private Prediction tablePrediction(List<String> orderedTeamIds) {
        String json = payloads.serialize(new LeagueTablePayload(orderedTeamIds));
        return prediction(PredictionType.LEAGUE_TABLE, "p-table", json);
    }

    private Prediction playerPickPrediction(String type, String playerId) {
        String json = payloads.serialize(new TopScorerPayload(playerId));
        return prediction(type, "p-" + type + "-" + playerId, json);
    }

    private Prediction prediction(String type, String id, String json) {
        return new Prediction(new PlacePrediction(id, "user1", "liga1", type, null, json, false));
    }

    private static ScoringRule rule(String key, int points) {
        return new ScoringRule(new UpsertScoringRule(UUID.randomUUID().toString(), key, points));
    }

    private static ResultBuilder result() {
        return new ResultBuilder();
    }

    /** Fluent builder for {@link ClubSeasonResult} with all-null defaults. */
    private static final class ResultBuilder {
        private String winnerTeamId;
        private String runnerUpTeamId;
        private String thirdTeamId;
        private Set<String> europaTeamIds;
        private Set<String> conferenceTeamIds;
        private Set<String> relegationTeamIds;
        private List<String> table;
        private Set<String> semifinalists;
        private Integer finalHomeGoals;
        private Integer finalAwayGoals;
        private String topScorerPlayerId;
        private String topAssisterPlayerId;

        ResultBuilder winnerTeamId(String v) { this.winnerTeamId = v; return this; }
        ResultBuilder relegationTeamIds(Set<String> v) { this.relegationTeamIds = v; return this; }
        ResultBuilder table(List<String> v) { this.table = v; return this; }
        ResultBuilder topScorerPlayerId(String v) { this.topScorerPlayerId = v; return this; }

        ClubSeasonResult build() {
            return new ClubSeasonResult(
                winnerTeamId, runnerUpTeamId, thirdTeamId,
                europaTeamIds, conferenceTeamIds, relegationTeamIds, table,
                semifinalists, finalHomeGoals, finalAwayGoals,
                topScorerPlayerId, topAssisterPlayerId
            );
        }
    }
}
