package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.prediction.domain.command.RecomputeAllForLeague;
import app.sabios.core.prediction.domain.command.ResolveSeasonPrediction;
import app.sabios.shared.ddd.CommandBus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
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

    /**
     * Resolves a season-long global prediction across every league of a
     * competition. For the club-competition props with no upstream feed
     * (champion / runner-up / 3rd / Europa / Conference / relegation / full table
     * / Pichichi / Zamora / top assister / first coach sacked / player of the
     * month). Idempotent + poison-proof (per-prediction isolation in the handler).
     *
     * <p>Body: {@code {competitionCode, type, targetId?, correctPayloadJson}}.
     * {@code targetId} is null except for {@code month_mvp} (the month key
     * {@code "YYYY-MM"}). {@code correctPayloadJson} mirrors the prediction
     * payload shape for the type ({@code {teamId}} / {@code {playerId}} /
     * {@code {teamIds:[...]}}).
     */
    @PostMapping("/resolve-season-prediction")
    public Map<String, Object> resolveSeasonPrediction(@Valid @RequestBody ResolveSeasonPredictionRequest request) {
        Object result = bus.handle(new ResolveSeasonPrediction(
            request.competitionCode(), request.type(), request.targetId(), request.correctPayloadJson()
        ));
        int scored = result instanceof Integer ? (int) result : 0;
        return Map.of(
            "success", true,
            "scored", scored,
            "competitionCode", request.competitionCode() == null ? "" : request.competitionCode(),
            "type", request.type() == null ? "" : request.type()
        );
    }

    /** Request body for {@link #resolveSeasonPrediction}. */
    public record ResolveSeasonPredictionRequest(
        @NotBlank String competitionCode,
        @NotBlank String type,
        @Size(max = 32) String targetId,
        @NotBlank @Size(max = 4000) String correctPayloadJson
    ) {
    }
}
