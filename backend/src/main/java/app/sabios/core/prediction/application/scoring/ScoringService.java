package app.sabios.core.prediction.application.scoring;

import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.domain.event.ScoringRulesSeeded;
import app.sabios.core.prediction.domain.model.LeagueScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.core.prediction.domain.payload.GroupThirdPayload;
import app.sabios.core.prediction.domain.payload.GroupWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
import app.sabios.core.prediction.domain.payload.TournamentWinnerPayload;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.Objects;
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
    public static final String K_REVELATION_TEAM            = "revelation_team";
    public static final String K_TOP_ASSISTER               = "top_assister";
    public static final String K_MATCH_MVP                  = "match_mvp";
    public static final String K_JOKER_MULTIPLIER           = "joker_multiplier";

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
        return rawPoints * (multiplier > 0 ? multiplier : 2);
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
}
