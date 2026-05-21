package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.prediction.domain.command.RecomputeAllForLeague;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Admin Scoring endpoints. {@code POST /recompute/{leagueId}} re-runs the
 * match_exact scoring pass for an entire league — useful after a scoring-rule
 * tweak or a back-fill of historical predictions.
 */
@RestController
@RequestMapping("/api/v1/admin/scoring")
@PreAuthorize("hasRole('ADMIN')")
public class AdminScoringController {

    private final CommandBus bus;

    public AdminScoringController(CommandBus bus) {
        this.bus = bus;
    }

    @PostMapping("/recompute/{leagueId}")
    public Map<String, Object> recompute(@PathVariable String leagueId) {
        Object result = bus.handle(new RecomputeAllForLeague(leagueId));
        int recomputed = result instanceof Integer ? (int) result : 0;
        // TODO(merge): tournament-wide types (tournament_winner / top_scorer /
        // group_winner) are not recomputed here — add a separate admin button
        // once we wire ScoreTournamentPredictionsHandler to the bus.
        return Map.of("success", true, "recomputed", recomputed, "leagueId", leagueId);
    }
}
