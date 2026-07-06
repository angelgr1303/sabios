package app.sabios.core.prediction.application.scoring;

import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.domain.event.ScoringRulesSeeded;
import app.sabios.core.prediction.domain.model.LeagueScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.core.prediction.domain.payload.FinalMatchupPayload;
import app.sabios.core.prediction.domain.payload.FinalScorePayload;
import app.sabios.core.prediction.domain.payload.GroupThirdPayload;
import app.sabios.core.prediction.domain.payload.GroupWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchCardsPayload;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.prediction.domain.payload.MatchExtraTimeWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchMvpPayload;
import app.sabios.core.prediction.domain.payload.MatchPenaltyWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchScorerPayload;
import app.sabios.core.prediction.domain.payload.SemifinalistsPayload;
import app.sabios.core.prediction.domain.payload.SilverBallPayload;
import app.sabios.core.prediction.domain.payload.ThirdPlacePayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
import app.sabios.core.prediction.domain.payload.TopScorerTeamPayload;
import app.sabios.core.prediction.domain.payload.TournamentWinnerPayload;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Pure scoring engine. Reads weights from the {@code scoring_rule} table via
 * {@link ScoringRuleRepository} into a lazy in-memory cache so the table is
 * hit at most once per JVM (and again whenever {@link ScoringRulesSeeded}
 * fires).
 *
 * <p>Joker handling: when {@link Prediction#isJoker()} is {@code true}, the
 * raw score is multiplied by 2. The multiplier is configurable via the
 * {@code joker_multiplier} rule key (default 2 in the seed).
 */
@Service
public class ScoringService {

    // Rule keys — match SABIOS.md exactly.
    public static final String K_MATCH_EXACT_SCORE          = "match_exact_score";
    public static final String K_MATCH_WINNER_ONLY          = "match_winner_only";
    public static final String K_MATCH_DRAW_ONLY            = "match_draw_only";
    public static final String K_GROUP_WINNER_1ST_CORRECT   = "group_winner_1st_correct";
    public static final String K_GROUP_WINNER_2ND_CORRECT   = "group_winner_2nd_correct";
    public static final String K_GROUP_WINNER_3RD_CORRECT   = "group_winner_3rd_correct";
    public static final String K_GROUP_WINNER_BOTH_CORRECT  = "group_winner_both_correct";
    public static final String K_TOURNAMENT_WINNER          = "tournament_winner";
    public static final String K_TOP_SCORER                 = "top_scorer";
    public static final String K_MVP                        = "mvp";
    public static final String K_GOLDEN_GLOVE               = "golden_glove";
    public static final String K_BEST_YOUNG_PLAYER          = "best_young_player";
    public static final String K_TOP_ASSISTER               = "top_assister";
    public static final String K_MATCH_MVP                  = "match_mvp";
    public static final String K_JOKER_MULTIPLIER           = "joker_multiplier";

    // Extended tournament-level prediction rule keys.
    public static final String K_FINAL_MATCHUP_MATCH        = "final_matchup_match";
    public static final String K_TOP_SCORER_TEAM_MATCH      = "top_scorer_team_match";
    public static final String K_SEMIFINALIST_CORRECT       = "semifinalist_correct";
    public static final String K_FINAL_SCORE_EXACT          = "final_score_exact";

    // New PLATINUM rule keys.
    public static final String K_THIRD_PLACE_MATCH          = "third_place_match";
    public static final String K_SILVER_BALL                = "silver_ball";
    public static final String K_MATCH_CARDS_CORRECT        = "match_cards_correct";
    public static final String K_MATCH_MVP_CORRECT          = "match_mvp_correct";
    public static final String K_MATCH_SCORER_CORRECT       = "match_scorer_correct";
    public static final String K_MATCH_EXTRA_TIME_WINNER        = "match_extra_time_winner";
    public static final String K_MATCH_PENALTY_WINNER           = "match_penalty_winner";
    public static final String K_MATCH_PENALTY_REACHED          = "match_penalty_reached";

    private final ScoringRuleRepository scoringRuleRepository;
    private final LeagueScoringRuleRepository leagueRuleRepository;
    private final PredictionPayloads payloads;
    private final ConcurrentHashMap<String, Integer> cache = new ConcurrentHashMap<>();
    private volatile boolean loaded = false;

    public ScoringService(
        ScoringRuleRepository scoringRuleRepository,
        LeagueScoringRuleRepository leagueRuleRepository,
        PredictionPayloads payloads
    ) {
        this.scoringRuleRepository = scoringRuleRepository;
        this.leagueRuleRepository = leagueRuleRepository;
        this.payloads = payloads;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onRulesSeeded(SpringEvent<ScoringRulesSeeded> event) {
        refresh();
    }

    /**
     * Force-reload the cache. Public so admin endpoints can call it after
     * tuning weights at runtime.
     */
    public void refresh() {
        cache.clear();
        loaded = false;
        loadIfNeeded();
    }

    private void loadIfNeeded() {
        if (loaded) return;
        synchronized (cache) {
            if (loaded) return;
            List<ScoringRule> all = scoringRuleRepository.all();
            for (ScoringRule rule : all) {
                cache.put(rule.ruleKey(), rule.points());
            }
            loaded = true;
        }
    }

    private int rule(String key) {
        loadIfNeeded();
        return cache.getOrDefault(key, 0);
    }

    /**
     * Returns the points for a rule, honoring any per-league override.
     * Platinum-tier leagues can override individual weights; this method
     * returns the override if present, otherwise the global default.
     */
    private int rule(String key, String leagueId) {
        return leagueRuleRepository.findByLeagueAndKey(leagueId, key)
            .map(LeagueScoringRule::points)
            .orElseGet(() -> rule(key));
    }

    private int applyJoker(Prediction prediction, int rawPoints) {
        if (rawPoints == 0 || !prediction.isJoker()) {
            return rawPoints;
        }
        int multiplier = rule(K_JOKER_MULTIPLIER, prediction.leagueId());
        // A multiplier of 0 or 1 means the joker is disabled: the prediction keeps
        // its base points with no bonus. Only multiply when a real bonus (>1) is set.
        // (Previously a configured 0 wrongly fell back to ×2, so hosts could not turn
        // the joker off — see the league that set joker_multiplier=0 yet still got ×2.)
        return multiplier > 1 ? rawPoints * multiplier : rawPoints;
    }

    // --- match_exact ---------------------------------------------------------

    public int scoreMatchExact(Prediction prediction, MatchSnapshot match) {
        MatchExactPayload payload = (MatchExactPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int actualHome = match.homeGoals();
        int actualAway = match.awayGoals();
        int predHome = payload.homeGoals();
        int predAway = payload.awayGoals();

        int raw;
        if (predHome == actualHome && predAway == actualAway) {
            raw = rule(K_MATCH_EXACT_SCORE, prediction.leagueId());
        } else if (actualHome == actualAway && predHome == predAway) {
            // Both predicted and actual are draws (different scoreline).
            raw = rule(K_MATCH_DRAW_ONLY, prediction.leagueId());
        } else if (actualHome != actualAway && winner(predHome, predAway) == winner(actualHome, actualAway)) {
            raw = rule(K_MATCH_WINNER_ONLY, prediction.leagueId());
        } else {
            raw = 0;
        }
        return applyJoker(prediction, raw);
    }

    private static int winner(int home, int away) {
        return Integer.compare(home, away); // -1 away, 0 draw, +1 home
    }

    // --- group_winner --------------------------------------------------------

    public int scoreGroupWinner(Prediction prediction, String actualFirstTeamId, String actualSecondTeamId) {
        GroupWinnerPayload payload = (GroupWinnerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int total = 0;
        boolean firstCorrect = Objects.equals(payload.firstTeamId(), actualFirstTeamId);
        boolean secondCorrect = Objects.equals(payload.secondTeamId(), actualSecondTeamId);
        if (firstCorrect)  total += rule(K_GROUP_WINNER_1ST_CORRECT, prediction.leagueId());
        if (secondCorrect) total += rule(K_GROUP_WINNER_2ND_CORRECT, prediction.leagueId());
        if (firstCorrect && secondCorrect) total += rule(K_GROUP_WINNER_BOTH_CORRECT, prediction.leagueId());
        return applyJoker(prediction, total);
    }

    // --- group_third ---------------------------------------------------------

    /**
     * PRO/PLATINUM-only. Awards {@code K_GROUP_WINNER_3RD_CORRECT} (default 2 pts)
     * when the predicted team for a group matches the actual third-place team.
     * Honors the joker multiplier.
     */
    public int scoreGroupThird(Prediction prediction, String actualThirdTeamId) {
        GroupThirdPayload payload = (GroupThirdPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.teamId(), actualThirdTeamId)
            ? rule(K_GROUP_WINNER_3RD_CORRECT, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- tournament_winner ---------------------------------------------------

    public int scoreTournamentWinner(Prediction prediction, String winnerTeamId) {
        TournamentWinnerPayload payload = (TournamentWinnerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.teamId(), winnerTeamId) ? rule(K_TOURNAMENT_WINNER, prediction.leagueId()) : 0;
        return applyJoker(prediction, raw);
    }

    // --- top_scorer ----------------------------------------------------------

    public int scoreTopScorer(Prediction prediction, String topScorerPlayerId) {
        TopScorerPayload payload = (TopScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), topScorerPlayerId) ? rule(K_TOP_SCORER, prediction.leagueId()) : 0;
        return applyJoker(prediction, raw);
    }

    // --- final_matchup -------------------------------------------------------

    /**
     * FREE-tier. Order-independent: awards {@link #K_FINAL_MATCHUP_MATCH}
     * (default 12 pts) when both predicted teams are present in the actual
     * finalist set. Honors the joker multiplier.
     */
    public int scoreFinalMatchup(Prediction prediction, Set<String> actualFinalists) {
        FinalMatchupPayload payload = (FinalMatchupPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        boolean match = actualFinalists != null
            && payload.teamAId() != null && payload.teamBId() != null
            && !Objects.equals(payload.teamAId(), payload.teamBId())
            && actualFinalists.contains(payload.teamAId())
            && actualFinalists.contains(payload.teamBId());
        int raw = match ? rule(K_FINAL_MATCHUP_MATCH, prediction.leagueId()) : 0;
        return applyJoker(prediction, raw);
    }

    // --- top_scorer_team -----------------------------------------------------

    /**
     * FREE-tier. Awards {@link #K_TOP_SCORER_TEAM_MATCH} (default 6 pts) when
     * the predicted team matches the team of the actual top scorer (Pichichi).
     */
    public int scoreTopScorerTeam(Prediction prediction, String actualTopScorerTeamId) {
        TopScorerTeamPayload payload = (TopScorerTeamPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.teamId(), actualTopScorerTeamId)
            ? rule(K_TOP_SCORER_TEAM_MATCH, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- semifinalists -------------------------------------------------------

    /**
     * PRO/PLATINUM-only. Awards {@link #K_SEMIFINALIST_CORRECT} (default 4 pts)
     * per correctly predicted semi-finalist, capped at 4 teams (max 16 pts
     * before joker). Order-independent — intersects the predicted IDs with the
     * actual semi-finalists.
     */
    public int scoreSemifinalists(Prediction prediction, Set<String> actualSemifinalists) {
        SemifinalistsPayload payload = (SemifinalistsPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        if (payload.teamIds() == null || actualSemifinalists == null) {
            return 0;
        }
        // Dedupe predicted IDs, then intersect with the actual set.
        Set<String> predicted = new HashSet<>(payload.teamIds());
        int hits = 0;
        for (String id : predicted) {
            if (actualSemifinalists.contains(id)) hits++;
        }
        if (hits > 4) hits = 4;
        int raw = hits * rule(K_SEMIFINALIST_CORRECT, prediction.leagueId());
        return applyJoker(prediction, raw);
    }

    // --- third_place ---------------------------------------------------------

    /**
     * PLATINUM-only. Awards {@link #K_THIRD_PLACE_MATCH} (default 8 pts) when
     * the predicted team matches the actual 3rd place (bronze medal) team.
     */
    public int scoreThirdPlace(Prediction prediction, String actualThirdPlaceTeamId) {
        ThirdPlacePayload payload = (ThirdPlacePayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.teamId(), actualThirdPlaceTeamId)
            ? rule(K_THIRD_PLACE_MATCH, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- silver_ball ---------------------------------------------------------

    /**
     * PLATINUM-only. Awards {@link #K_SILVER_BALL} (default 10 pts) when the
     * predicted player matches the actual Balon de Plata recipient.
     */
    public int scoreSilverBall(Prediction prediction, String actualSilverBallPlayerId) {
        SilverBallPayload payload = (SilverBallPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), actualSilverBallPlayerId)
            ? rule(K_SILVER_BALL, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- match_cards ---------------------------------------------------------

    /**
     * PLATINUM-only. Awards {@link #K_MATCH_CARDS_CORRECT} (default 3 pts)
     * when the predicted card range matches the actual total cards for the match.
     * Ranges: "low" (&lt;3), "medium" (3-5), "high" (&gt;5).
     */
    public int scoreMatchCards(Prediction prediction, int actualTotalCards) {
        MatchCardsPayload payload = (MatchCardsPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        String actualRange = cardRange(actualTotalCards);
        int raw = Objects.equals(payload.range(), actualRange)
            ? rule(K_MATCH_CARDS_CORRECT, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    static String cardRange(int totalCards) {
        if (totalCards < 3) return "low";
        if (totalCards <= 5) return "medium";
        return "high";
    }

    // --- match_mvp -----------------------------------------------------------

    /**
     * PLATINUM-only. Awards {@link #K_MATCH_MVP_CORRECT} (default 4 pts) when
     * the predicted player matches the actual Man of the Match for a specific match.
     */
    public int scoreMatchMvp(Prediction prediction, String actualMotmPlayerId) {
        MatchMvpPayload payload = (MatchMvpPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), actualMotmPlayerId)
            ? rule(K_MATCH_MVP_CORRECT, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- match_scorer --------------------------------------------------------

    /**
     * PLATINUM-only. Awards {@link #K_MATCH_SCORER_CORRECT} (default 3 pts)
     * <em>per goal</em> the predicted player scored in the match: a brace pays
     * double, a hat-trick triple, and so on. The scorer list is supplied by the
     * match snapshot with multiplicity preserved (admin-resolved, since the
     * football-data free tier does not expose per-match scorers).
     */
    public int scoreMatchScorer(Prediction prediction, List<String> actualScorerPlayerIds) {
        MatchScorerPayload payload = (MatchScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        long goals = actualScorerPlayerIds == null ? 0
            : actualScorerPlayerIds.stream().filter(id -> id.equals(payload.playerId())).count();
        int raw = (int) goals * rule(K_MATCH_SCORER_CORRECT, prediction.leagueId());
        return applyJoker(prediction, raw);
    }

    // --- best_young_player ---------------------------------------------------

    /**
     * PRO-tier. Awards {@link #K_BEST_YOUNG_PLAYER} (default 8 pts) when
     * the predicted player matches the FIFA Young Player Award recipient.
     * Payload reuses {@link TopScorerPayload} ({@code playerId}).
     */
    public int scoreBestYoungPlayer(Prediction prediction, String actualYoungPlayerId) {
        TopScorerPayload payload = (TopScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), actualYoungPlayerId)
            ? rule(K_BEST_YOUNG_PLAYER, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- mvp (Balón de Oro) --------------------------------------------------

    /**
     * PRO/PLATINUM. Awards {@link #K_MVP} (default 15 pts) when the predicted
     * player matches the actual Golden Ball (tournament MVP) recipient. Payload
     * reuses {@link TopScorerPayload} ({@code playerId}).
     */
    public int scoreMvp(Prediction prediction, String actualMvpPlayerId) {
        TopScorerPayload payload = (TopScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), actualMvpPlayerId)
            ? rule(K_MVP, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- golden_glove (Guante de Oro / mejor portero) ------------------------

    /**
     * PRO/PLATINUM. Awards {@link #K_GOLDEN_GLOVE} (default 12 pts) when the
     * predicted player matches the actual Golden Glove (best goalkeeper). Payload
     * reuses {@link TopScorerPayload} ({@code playerId}).
     */
    public int scoreGoldenGlove(Prediction prediction, String actualGoldenGlovePlayerId) {
        TopScorerPayload payload = (TopScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), actualGoldenGlovePlayerId)
            ? rule(K_GOLDEN_GLOVE, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- top_assister (Máximo asistente) -------------------------------------

    /**
     * PRO/PLATINUM. Awards {@link #K_TOP_ASSISTER} (default 10 pts) when the
     * predicted player matches the actual top assister. Payload reuses
     * {@link TopScorerPayload} ({@code playerId}).
     */
    public int scoreTopAssister(Prediction prediction, String actualTopAssisterPlayerId) {
        TopScorerPayload payload = (TopScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), actualTopAssisterPlayerId)
            ? rule(K_TOP_ASSISTER, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- final_score ---------------------------------------------------------

    /**
     * PLATINUM-only. Awards {@link #K_FINAL_SCORE_EXACT} (default 30 pts) when
     * both predicted goals match the actual final's home/away assignment.
     */
    public int scoreFinalScore(Prediction prediction, int actualHome, int actualAway) {
        FinalScorePayload payload = (FinalScorePayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = (payload.homeGoals() == actualHome && payload.awayGoals() == actualAway)
            ? rule(K_FINAL_SCORE_EXACT, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- match_extra_time_winner / match_penalty_winner ----------------------
    // Duration values mirror Match.DURATION_* (kept local to avoid a tournament
    // import from the scoring engine). Both predictions are only meaningful when
    // the 90' result was a draw and the tie ran into extra time / penalties.
    private static final String DURATION_EXTRA_TIME       = "extra_time";
    private static final String DURATION_PENALTY_SHOOTOUT = "penalty_shootout";

    /**
     * PRO+ (knockout only). Awards {@link #K_MATCH_EXTRA_TIME_WINNER} when the
     * match was actually settled IN extra time (not penalties) and the predicted
     * team is the winner.
     */
    public int scoreMatchExtraTimeWinner(Prediction prediction, String resultDuration, String winnerTeamId) {
        MatchExtraTimeWinnerPayload payload = (MatchExtraTimeWinnerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = DURATION_EXTRA_TIME.equals(resultDuration) && Objects.equals(payload.teamId(), winnerTeamId)
            ? rule(K_MATCH_EXTRA_TIME_WINNER, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    /**
     * PLATINUM-only (knockout only). When the match actually went to a penalty
     * shootout, awards {@link #K_MATCH_PENALTY_WINNER} if the predicted team won
     * it, or a smaller {@link #K_MATCH_PENALTY_REACHED} consolation for merely
     * calling that the tie would reach penalties (wrong shootout winner). Reaching
     * penalties is a genuine extra prediction — the tie survived extra time too —
     * and isn't otherwise rewarded (unlike extra time, which only happens on a
     * 90' draw that {@code match_exact} already scores). 0 if it didn't go to
     * penalties at all.
     */
    public int scoreMatchPenaltyWinner(Prediction prediction, String resultDuration, String winnerTeamId) {
        MatchPenaltyWinnerPayload payload = (MatchPenaltyWinnerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw;
        if (!DURATION_PENALTY_SHOOTOUT.equals(resultDuration)) {
            raw = 0;
        } else if (Objects.equals(payload.teamId(), winnerTeamId)) {
            raw = rule(K_MATCH_PENALTY_WINNER, prediction.leagueId());
        } else {
            raw = rule(K_MATCH_PENALTY_REACHED, prediction.leagueId());
        }
        return applyJoker(prediction, raw);
    }
}
