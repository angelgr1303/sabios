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
import app.sabios.core.prediction.domain.payload.LeagueWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchCardsPayload;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.prediction.domain.payload.MatchMvpPayload;
import app.sabios.core.prediction.domain.payload.MatchAssisterPayload;
import app.sabios.core.prediction.domain.payload.MatchExtraTimeWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchPenaltyWinnerPayload;
import app.sabios.core.prediction.domain.payload.MatchScorerPayload;
import app.sabios.core.prediction.domain.payload.SemifinalistsPayload;
import app.sabios.core.prediction.domain.payload.SilverBallPayload;
import app.sabios.core.prediction.domain.payload.ThirdPlacePayload;
import app.sabios.core.prediction.domain.payload.TopScorerPayload;
import app.sabios.core.prediction.domain.payload.TopScorerTeamPayload;
import app.sabios.core.prediction.domain.payload.TournamentWinnerPayload;
import app.sabios.shared.ddd.SpringEvent;
import org.springframework.beans.factory.ObjectProvider;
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
    public static final String K_MATCH_EXTRA_TIME_WINNER    = "match_extra_time_winner";
    public static final String K_MATCH_PENALTY_WINNER       = "match_penalty_winner";
    public static final String K_MATCH_PENALTY_REACHED      = "match_penalty_reached";
    // Sibling of the goalscorer, but FLAT per assist (no position weighting —
    // assists aren't position-weighted). Points = assists by the player × this key.
    public static final String K_MATCH_ASSISTER_CORRECT     = "match_assister_correct";

    // Position-weighted goalscorer rule keys. A rarer scorer (GK > DEF > MID >
    // FWD) is worth more per goal. The bucket is resolved from the predicted
    // player's position via PlayerPositionBucket (single source of truth, mirrored
    // by the frontend). K_MATCH_SCORER_CORRECT stays as the legacy/flat fallback.
    public static final String K_MATCH_SCORER_GK            = "match_scorer_gk";
    public static final String K_MATCH_SCORER_DEF           = "match_scorer_def";
    public static final String K_MATCH_SCORER_MID           = "match_scorer_mid";
    public static final String K_MATCH_SCORER_FWD           = "match_scorer_fwd";

    // Club competition (LaLiga / Champions) season-end rule keys. These are
    // registered + configurable now; the actual season-end resolution + scoring
    // computation is out of scope (see TODO in the global-scoring handler).
    public static final String K_LEAGUE_WINNER              = "league_winner";
    public static final String K_LEAGUE_RUNNER_UP           = "league_runner_up";
    public static final String K_LEAGUE_THIRD               = "league_third";
    public static final String K_LEAGUE_EUROPA_PER_TEAM     = "league_europa_per_team";
    public static final String K_LEAGUE_CONFERENCE_PER_TEAM = "league_conference_per_team";
    public static final String K_LEAGUE_RELEGATION_PER_TEAM = "league_relegation_per_team";
    public static final String K_LEAGUE_TABLE_PER_POSITION  = "league_table_per_position";
    // TODO: season resolution + scoring computation for the league_* globals
    //       (winner / runner-up / third / europa / conference / relegation / table).
    //       Mirror scoreTournamentWinner / scoreSemifinalists once the season-end
    //       standings feed exists. Only the rule keys + defaults are wired today.

    // Club competition (LaLiga / Champions) season player-prop rule keys.
    public static final String K_COACH_SACKED               = "coach_sacked";
    public static final String K_MONTH_MVP                  = "month_mvp";
    // K_TOP_ASSISTER already declared above (shared WC/club Pichichi-style prop).

    private final ScoringRuleRepository scoringRuleRepository;
    private final LeagueScoringRuleRepository leagueRuleRepository;
    private final PredictionPayloads payloads;
    /**
     * Optional stake-multiplier port (the powerup BC supplies the bean). Injected
     * via {@link ObjectProvider} so the prediction context boots stand-alone:
     * when no bean is present we fail-closed to a ×1 multiplier.
     */
    private final ObjectProvider<PredictionStakeMultiplierPort> stakeMultiplier;
    /**
     * Optional player-position read port (the prediction infra supplies the
     * bean). Injected via {@link ObjectProvider} so the prediction context boots
     * stand-alone: when no bean is present, a {@code match_scorer} pick fails
     * closed to the MID bucket (never throws, never scores a correct pick as 0).
     */
    private final ObjectProvider<PlayerPositionPort> playerPosition;
    private final ConcurrentHashMap<String, Integer> cache = new ConcurrentHashMap<>();
    private volatile boolean loaded = false;

    public ScoringService(
        ScoringRuleRepository scoringRuleRepository,
        LeagueScoringRuleRepository leagueRuleRepository,
        PredictionPayloads payloads,
        ObjectProvider<PredictionStakeMultiplierPort> stakeMultiplier,
        ObjectProvider<PlayerPositionPort> playerPosition
    ) {
        this.scoringRuleRepository = scoringRuleRepository;
        this.leagueRuleRepository = leagueRuleRepository;
        this.payloads = payloads;
        this.stakeMultiplier = stakeMultiplier;
        this.playerPosition = playerPosition;
    }

    /**
     * Applies the double-or-nada stake multiplier to a per-match prop's points,
     * but only on a win ({@code points > 0}). Fail-closed: no bean / read error
     * → ×1. Activating the power-up already debited the coins, so a miss
     * (0 points) needs no further effect.
     */
    private int applyStakeMultiplier(Prediction prediction, int points) {
        if (points <= 0) {
            return points;
        }
        PredictionStakeMultiplierPort port = stakeMultiplier.getIfAvailable();
        if (port == null) {
            return points;
        }
        try {
            int mult = port.multiplierFor(prediction.id());
            return mult > 1 ? points * mult : points;
        } catch (RuntimeException e) {
            // Fail-closed: never let a power-up read crash or inflate scoring.
            return points;
        }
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

    // --- mvp -----------------------------------------------------------------

    /**
     * PRO/PLATINUM. Awards {@link #K_MVP} when the predicted player matches the
     * actual season MVP (the WC Balón de Oro, or the UEFA Champions League
     * Player of the Season). Same {@code { playerId }} payload as the other
     * single-player awards; honors the joker multiplier.
     */
    public int scoreMvp(Prediction prediction, String mvpPlayerId) {
        TopScorerPayload payload = (TopScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), mvpPlayerId) ? rule(K_MVP, prediction.leagueId()) : 0;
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
        return applyStakeMultiplier(prediction, applyJoker(prediction, raw));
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
        return applyStakeMultiplier(prediction, applyJoker(prediction, raw));
    }

    // --- match_scorer --------------------------------------------------------

    /**
     * PLATINUM-only. Awards points <em>per goal</em> the predicted player scored
     * in the match (a brace pays double, a hat-trick triple, …), weighted by the
     * predicted player's <strong>position bucket</strong>: a goalkeeper scoring is
     * worth the most, then defender, then midfielder, then forward (a GK/DEF goal
     * is rare/surprising).
     *
     * <p>The bucket → rule-key mapping is owned by {@link PlayerPositionBucket}
     * (single source of truth, mirrored by the frontend). The player's position is
     * resolved through the optional {@link PlayerPositionPort}: if the port is
     * absent, the player is unknown, or the position is unrecognised, it falls back
     * to the MID bucket — never throwing and never scoring a correct pick as 0. If
     * the chosen bucket rule has no points configured, it falls back to the legacy
     * flat {@link #K_MATCH_SCORER_CORRECT}.
     *
     * <p>The scorer list is supplied by the match snapshot with multiplicity
     * preserved (admin-resolved, since the football-data free tier does not expose
     * per-match scorers).
     */
    public int scoreMatchScorer(Prediction prediction, List<String> actualScorerPlayerIds) {
        MatchScorerPayload payload = (MatchScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        long goals = actualScorerPlayerIds == null ? 0
            : actualScorerPlayerIds.stream().filter(id -> Objects.equals(id, payload.playerId())).count();
        int raw = (int) goals * matchScorerPointsPerGoal(payload.playerId(), prediction.leagueId());
        return applyStakeMultiplier(prediction, applyJoker(prediction, raw));
    }

    /**
     * Per-goal points for a {@code match_scorer} pick, resolved from the predicted
     * player's position bucket. Fail-closed at every step: a position read error
     * yields the MID bucket; a bucket rule with no configured points falls back to
     * the flat {@link #K_MATCH_SCORER_CORRECT}.
     */
    private int matchScorerPointsPerGoal(String playerId, String leagueId) {
        String position = null;
        PlayerPositionPort port = playerPosition.getIfAvailable();
        if (port != null) {
            try {
                position = port.positionOf(playerId);
            } catch (RuntimeException e) {
                // Fail-closed: a position read must never crash scoring. Unknown
                // position → MID bucket below.
                position = null;
            }
        }
        var bucket = app.sabios.core.prediction.domain.scoring.PlayerPositionBucket.of(position);
        int points = rule(bucket.ruleKey(), leagueId);
        if (points <= 0) {
            // Bucket rule not seeded / set to 0 → legacy flat fallback so a correct
            // pick always pays at least the configured baseline.
            points = rule(K_MATCH_SCORER_CORRECT, leagueId);
        }
        return points;
    }

    // --- match_assister ------------------------------------------------------

    /**
     * PLATINUM-only. Exact sibling of {@link #scoreMatchScorer} but for assists:
     * awards points <em>per assist</em> the predicted player provided in the match
     * (two assists pays double, …). Unlike the goalscorer, assists are <strong>not
     * position-weighted</strong>, so the points are FLAT: every assist is worth the
     * configured {@link #K_MATCH_ASSISTER_CORRECT} (default 4), with the joker and
     * stake multipliers composed on top exactly like the scorer.
     *
     * <p>The assister list is supplied by the match snapshot with multiplicity
     * preserved (admin-resolved, since the football-data free tier does not expose
     * per-match assists). {@code null} means the match has no assist data yet.
     */
    public int scoreMatchAssister(Prediction prediction, List<String> actualAssisterPlayerIds) {
        MatchAssisterPayload payload = (MatchAssisterPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        long assists = actualAssisterPlayerIds == null ? 0
            : actualAssisterPlayerIds.stream().filter(id -> Objects.equals(id, payload.playerId())).count();
        int raw = (int) assists * rule(K_MATCH_ASSISTER_CORRECT, prediction.leagueId());
        return applyStakeMultiplier(prediction, applyJoker(prediction, raw));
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

    // --- top_assister --------------------------------------------------------

    /**
     * PRO-tier. Awards {@link #K_TOP_ASSISTER} when the predicted player matches
     * the actual season top-assist provider. Payload reuses {@link TopScorerPayload}
     * ({@code playerId}).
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

    // --- golden_glove (Zamora) ----------------------------------------------

    /**
     * PRO-tier. Awards {@link #K_GOLDEN_GLOVE} when the predicted player matches
     * the actual best-goalkeeper (Zamora) recipient. Payload reuses
     * {@link TopScorerPayload} ({@code playerId}). Exposed for the season-prediction
     * resolution; the WC path scores it via the tournament awards feed.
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

    // --- coach_sacked --------------------------------------------------------

    /**
     * PRO-tier club season prop. Awards {@link #K_COACH_SACKED} when the
     * predicted team matches the team whose manager was the first sacked this
     * season. Payload reuses {@link LeagueWinnerPayload} ({@code teamId}).
     */
    public int scoreCoachSacked(Prediction prediction, String actualSackedTeamId) {
        LeagueWinnerPayload payload = (LeagueWinnerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.teamId(), actualSackedTeamId)
            ? rule(K_COACH_SACKED, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- month_mvp -----------------------------------------------------------

    /**
     * PRO-tier club season prop. Awards {@link #K_MONTH_MVP} when the predicted
     * player matches the player of the month. One prediction per month, keyed by
     * {@code targetId="YYYY-MM"} — the caller resolves a single month's correct
     * player and scores only that month's predictions. Payload reuses
     * {@link TopScorerPayload} ({@code playerId}).
     */
    public int scoreMonthMvp(Prediction prediction, String actualMonthMvpPlayerId) {
        TopScorerPayload payload = (TopScorerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.playerId(), actualMonthMvpPlayerId)
            ? rule(K_MONTH_MVP, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- league_winner / league_runner_up / league_third --------------------

    /**
     * Single final-table position (champion / 2nd / 3rd). Awards the matching
     * rule key when the predicted team is correct. All three share the
     * {@link LeagueWinnerPayload} ({@code teamId}) shape; the caller passes the
     * rule key for the position being resolved.
     */
    public int scoreLeagueSinglePosition(Prediction prediction, String ruleKey, String actualTeamId) {
        LeagueWinnerPayload payload = (LeagueWinnerPayload) payloads.deserialize(
            prediction.payloadJson(), prediction.type()
        );
        int raw = Objects.equals(payload.teamId(), actualTeamId)
            ? rule(ruleKey, prediction.leagueId())
            : 0;
        return applyJoker(prediction, raw);
    }

    // --- league_europa / league_conference / league_relegation --------------

    /**
     * Order-independent team set (Europa / Conference qualifiers, relegated
     * teams). Awards {@code ruleKey} <em>per correct team</em>, intersecting the
     * predicted set with the actual set (deduped). Mirrors
     * {@link #scoreSemifinalists}. The caller passes the per-team rule key.
     */
    public int scoreLeagueTeamSet(Prediction prediction, String ruleKey, Set<String> actualTeamIds) {
        app.sabios.core.prediction.domain.payload.LeagueTeamSetPayload payload =
            (app.sabios.core.prediction.domain.payload.LeagueTeamSetPayload) payloads.deserialize(
                prediction.payloadJson(), prediction.type()
            );
        if (payload.teamIds() == null || actualTeamIds == null) {
            return applyJoker(prediction, 0);
        }
        Set<String> predicted = new HashSet<>(payload.teamIds());
        int hits = 0;
        for (String id : predicted) {
            if (actualTeamIds.contains(id)) hits++;
        }
        int raw = hits * rule(ruleKey, prediction.leagueId());
        return applyJoker(prediction, raw);
    }

    // --- league_table --------------------------------------------------------

    /**
     * PLATINUM-only. Awards {@link #K_LEAGUE_TABLE_PER_POSITION} per team placed
     * in its exact final position. Position is significant: index {@code i} of
     * the predicted list must equal index {@code i} of the actual ordered
     * standings.
     */
    public int scoreLeagueTable(Prediction prediction, List<String> actualOrderedTeamIds) {
        app.sabios.core.prediction.domain.payload.LeagueTablePayload payload =
            (app.sabios.core.prediction.domain.payload.LeagueTablePayload) payloads.deserialize(
                prediction.payloadJson(), prediction.type()
            );
        List<String> predicted = payload.teamIds();
        if (predicted == null || actualOrderedTeamIds == null) {
            return applyJoker(prediction, 0);
        }
        int n = Math.min(predicted.size(), actualOrderedTeamIds.size());
        int hits = 0;
        for (int i = 0; i < n; i++) {
            if (Objects.equals(predicted.get(i), actualOrderedTeamIds.get(i))) hits++;
        }
        int raw = hits * rule(K_LEAGUE_TABLE_PER_POSITION, prediction.leagueId());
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
