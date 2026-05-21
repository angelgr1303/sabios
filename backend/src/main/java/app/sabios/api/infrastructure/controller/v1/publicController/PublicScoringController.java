package app.sabios.api.infrastructure.controller.v1.publicController;

import app.sabios.core.prediction.application.query.ScoringRuleCatalog;
import app.sabios.core.prediction.application.query.ScoringRuleView;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Public catalog of scoring rules so every user (including unauthenticated
 * landings) can see exactly how points are awarded.
 */
@RestController
@RequestMapping("/api/v1/public/scoring")
public class PublicScoringController {

    private final ScoringRuleRepository repository;

    public PublicScoringController(ScoringRuleRepository repository) {
        this.repository = repository;
    }

    @GetMapping("/rules")
    public List<ScoringRuleView> rules() {
        Map<String, Integer> defaults = repository.all().stream()
            .collect(Collectors.toMap(ScoringRule::ruleKey, ScoringRule::points));

        List<ScoringRuleView> out = new ArrayList<>();
        // Iterate the catalog so the order matches the human-readable list.
        ScoringRuleCatalog.all().forEach((key, meta) -> {
            int points = defaults.getOrDefault(key, 0);
            out.add(new ScoringRuleView(key, points, false, meta[0], meta[1]));
        });
        // Append any DB rules not present in the static catalog (so future
        // additions surface even before the catalog ships an entry).
        for (ScoringRule rule : repository.all()) {
            if (!ScoringRuleCatalog.all().containsKey(rule.ruleKey())) {
                out.add(new ScoringRuleView(rule.ruleKey(), rule.points(), false, rule.ruleKey(), ""));
            }
        }
        return out;
    }
}
