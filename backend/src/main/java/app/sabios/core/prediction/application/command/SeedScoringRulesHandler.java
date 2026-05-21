package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.command.SeedScoringRules;
import app.sabios.core.prediction.domain.command.UpsertScoringRule;
import app.sabios.core.prediction.domain.event.ScoringRulesSeeded;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainEventPublisher;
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

    @Override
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
        Map<String, Integer> values = new LinkedHashMap<>();
        values.put(ScoringService.K_MATCH_EXACT_SCORE,          5);
        values.put(ScoringService.K_MATCH_WINNER_ONLY,          2);
        values.put(ScoringService.K_MATCH_DRAW_ONLY,            2);
        values.put(ScoringService.K_GROUP_WINNER_1ST_CORRECT,   4);
        values.put(ScoringService.K_GROUP_WINNER_2ND_CORRECT,   3);
        values.put(ScoringService.K_GROUP_WINNER_3RD_CORRECT,   2);
        values.put(ScoringService.K_GROUP_WINNER_BOTH_CORRECT,  3);
        values.put(ScoringService.K_TOURNAMENT_WINNER,         25);
        values.put(ScoringService.K_TOP_SCORER,                15);
        values.put(ScoringService.K_MVP,                       10);
        values.put(ScoringService.K_GOLDEN_GLOVE,              10);
        values.put(ScoringService.K_REVELATION_TEAM,            8);
        values.put(ScoringService.K_TOP_ASSISTER,               8);
        values.put(ScoringService.K_MATCH_MVP,                  5);
        values.put(ScoringService.K_JOKER_MULTIPLIER,           2);
        // Extended tournament-level rules.
        values.put(ScoringService.K_FINAL_MATCHUP_MATCH,       12);
        values.put(ScoringService.K_TOP_SCORER_TEAM_MATCH,      6);
        values.put(ScoringService.K_SEMIFINALIST_CORRECT,       4);
        values.put(ScoringService.K_FIRST_ELIMINATED_MATCH,     8);
        values.put(ScoringService.K_TOTAL_GOALS_EXACT,         10);
        values.put(ScoringService.K_TOTAL_GOALS_WITHIN_5,       5);
        values.put(ScoringService.K_TOTAL_GOALS_WITHIN_10,      2);
        values.put(ScoringService.K_FINAL_SCORE_EXACT,         30);
        return values;
    }
}
