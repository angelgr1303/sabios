package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.SeedScoringRules;
import app.sabios.core.prediction.domain.command.UpsertScoringRule;
import app.sabios.core.prediction.domain.event.ScoringRulesSeeded;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainEventPublisher;
import app.sabios.shared.infrastructure.cache.CacheConfig;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Inserts the default scoring rule rows (idempotent — existing keys are
 * preserved). Numbers mirror SABIOS.md exactly.
 */
@Component
public class SeedScoringRulesHandler implements CommandHandler<SeedScoringRules> {

    private final ScoringRuleRepository repository;

    public SeedScoringRulesHandler(ScoringRuleRepository repository) {
        this.repository = repository;
    }

    // Seeding may write new rule rows; clear the rules cache so the public
    // catalog endpoint surfaces them on the next request.
    @Override
    @CacheEvict(cacheNames = CacheConfig.SCORING_RULES, allEntries = true)
    public Object handle(SeedScoringRules command) {
        Map<String, Integer> defaults = defaults();
        for (Map.Entry<String, Integer> entry : defaults.entrySet()) {
            String key = entry.getKey();
            int points = entry.getValue();
            if (repository.findByKey(key).isEmpty()) {
                ScoringRule rule = new ScoringRule(
                    new UpsertScoringRule(UUID.randomUUID().toString(), key, points)
                );
                repository.save(rule);
            }
        }
        DomainEventPublisher.publish(new ScoringRulesSeeded(command));
        return null;
    }

    /**
     * Default rule values from SABIOS.md. Exposed for tests.
     */
    public static Map<String, Integer> defaults() {
        // Balanced rubric — see CLAUDE.md / SABIOS.md scoring rationale.
        // Globals weighted up so they're meaningful vs. 100+ per-match picks;
        // match_exact stays modest so it doesn't dominate the leaderboard.
        Map<String, Integer> values = new LinkedHashMap<>();

        // --- Per-match (FREE) ---
        values.put(ScoringService.K_MATCH_EXACT_SCORE,          5);
        values.put(ScoringService.K_MATCH_WINNER_ONLY,          2);
        values.put(ScoringService.K_MATCH_DRAW_ONLY,            2);
        // --- Groups (FREE for 1º/2º, PRO for 3º) ---
        values.put(ScoringService.K_GROUP_WINNER_1ST_CORRECT,   4);
        values.put(ScoringService.K_GROUP_WINNER_2ND_CORRECT,   3);
        values.put(ScoringService.K_GROUP_WINNER_3RD_CORRECT,   2);
        values.put(ScoringService.K_GROUP_WINNER_BOTH_CORRECT,  3); // bonus → 10 pts if 1º+2º
        // --- Tournament globals (FREE) ---
        values.put(ScoringService.K_TOURNAMENT_WINNER,         40); // flagship FREE pick
        values.put(ScoringService.K_TOP_SCORER,                20);
        values.put(ScoringService.K_TOP_SCORER_TEAM_MATCH,      5);
        values.put(ScoringService.K_FINAL_MATCHUP_MATCH,       15);
        // --- Tournament globals (PRO) ---
        values.put(ScoringService.K_MVP,                       15);
        values.put(ScoringService.K_GOLDEN_GLOVE,              12);
        values.put(ScoringService.K_BEST_YOUNG_PLAYER,          8); // was revelation_team
        values.put(ScoringService.K_TOP_ASSISTER,              10);
        values.put(ScoringService.K_SEMIFINALIST_CORRECT,       4); // × up to 4 = 16 max
        // --- PLATINUM-only ---
        values.put(ScoringService.K_THIRD_PLACE_MATCH,          8);
        values.put(ScoringService.K_SILVER_BALL,               10);
        values.put(ScoringService.K_MATCH_CARDS_CORRECT,        3); // per match
        values.put(ScoringService.K_MATCH_MVP_CORRECT,          4); // per match
        values.put(ScoringService.K_MATCH_SCORER_CORRECT,       3); // legacy/flat fallback per goal when position can't be resolved
        // Position-weighted goalscorer — per goal, by the predicted player's position
        // bucket (strictly descending GK > DEF > MID > FWD: a GK/DEF goal is rare).
        // Bucket mapping owned by PlayerPositionBucket; mirrored by the frontend.
        values.put(ScoringService.K_MATCH_SCORER_GK,           10); // goalkeeper scores — rarest
        values.put(ScoringService.K_MATCH_SCORER_DEF,           7); // defender scores
        values.put(ScoringService.K_MATCH_SCORER_MID,           5); // midfielder scores (also the unknown-position fallback bucket)
        values.put(ScoringService.K_MATCH_SCORER_FWD,           3); // forward scores — most common
        values.put(ScoringService.K_MATCH_ASSISTER_CORRECT,     4); // per assist — flat (assists aren't position-weighted)
        values.put(ScoringService.K_MATCH_SCORER_CORRECT,       3); // per goal the predicted goalscorer scored (brace = 6, hat-trick = 9…)
        values.put(ScoringService.K_MATCH_EXTRA_TIME_WINNER,        6); // knockout draw: who wins IN extra time (PRO+)
        values.put(ScoringService.K_MATCH_PENALTY_WINNER,           6); // knockout draw: who wins the shootout (PLATINUM)
        values.put(ScoringService.K_MATCH_PENALTY_REACHED,          2); // knockout draw: tie reached penalties, wrong winner (PLATINUM consolation)
        values.put(ScoringService.K_MATCH_MVP,                  5); // per knockout match (legacy key)
        values.put(ScoringService.K_FINAL_SCORE_EXACT,         50); // mythical pick — hardest, worth 10 perfect matches
        // --- Club competition (LaLiga / Champions) season globals ---
        // Resolved at season end by ScoreClubSeasonGlobals (or manually via
        // ResolveSeasonPrediction for the jury/no-feed props).
        values.put(ScoringService.K_LEAGUE_WINNER,             30); // FREE — champion
        values.put(ScoringService.K_LEAGUE_RUNNER_UP,          20); // PRO — 2nd
        values.put(ScoringService.K_LEAGUE_THIRD,              15); // PRO — 3rd
        values.put(ScoringService.K_LEAGUE_EUROPA_PER_TEAM,    10); // PRO — per correct Europa League team (up to 2)
        values.put(ScoringService.K_LEAGUE_CONFERENCE_PER_TEAM,10); // PRO — per correct Conference League team (1)
        values.put(ScoringService.K_LEAGUE_RELEGATION_PER_TEAM,10); // PRO — per correct relegated team (3)
        values.put(ScoringService.K_LEAGUE_TABLE_PER_POSITION,  5); // PLATINUM — per exact final position
        // --- Club competition (LaLiga / Champions) season player props ---
        values.put(ScoringService.K_COACH_SACKED,              15); // PRO — first manager sacked (team)
        values.put(ScoringService.K_MONTH_MVP,                  8); // PRO — player of the month (per month)
        // K_TOP_ASSISTER already seeded above (10) — shared WC/club prop.
        // --- Multipliers ---
        values.put(ScoringService.K_JOKER_MULTIPLIER,           2); // ×2 on a single prediction per matchday (PRO)
        return values;
    }
}
