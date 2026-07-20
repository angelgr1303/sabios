package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.prediction.domain.command.RecomputeAllForLeague;
import app.sabios.core.prediction.domain.command.ResolveSeasonPrediction;
import app.sabios.core.prediction.domain.command.ScoreClubSeasonGlobals;
import app.sabios.core.prediction.domain.command.ScoreGroupStandings;
import app.sabios.core.prediction.domain.command.ScoreTournamentGlobals;
import app.sabios.core.prediction.domain.payload.GroupStandingPayload;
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

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Admin Scoring endpoints.
 *
 * <ul>
 *   <li>{@code POST /recompute/{leagueId}} re-runs the match_exact scoring pass
 *       for an entire league — useful after a scoring-rule tweak or a back-fill.</li>
 *   <li>{@code POST /score-group-standings} resolves the per-group bets
 *       ({@code group_winner} 1st/2nd + {@code group_third} 3rd) from
 *       admin-entered standings, since the football-data free feed has no
 *       standings endpoint.</li>
 *   <li>{@code POST /score-globals} scores every tournament-wide (global)
 *       prediction — winner, finalists, semifinalists, top scorer / assister,
 *       final score, MVP, Golden Glove, Silver Ball, best young, third place —
 *       from the current tournament's resolved outcomes. Idempotent.</li>
 *   <li>{@code POST /score-club-globals/{competitionCode}} scores the club
 *       season globals (league_* table positions, Pichichi, top assister, and
 *       the Champions cup outcomes) of every league bound to that competition,
 *       each against its own season's truth. Idempotent.</li>
 * </ul>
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

    /**
     * Scores the per-group bets from admin-entered standings. Each row carries a
     * group key (A..L) plus the actual 1st / 2nd / 3rd team ids. {@code thirdTeamId}
     * is optional (only PRO/PLATINUM leagues run the group_third bet). Idempotent:
     * re-submitting the same standings does not move points. Returns the number of
     * predictions (re)scored across all leagues.
     */
    @PostMapping("/score-group-standings")
    public Map<String, Object> scoreGroupStandings(@RequestBody GroupStandingsRequest body) {
        Map<String, GroupStandingPayload> standings = new LinkedHashMap<>();
        if (body != null && body.groups() != null) {
            for (GroupStandingRow row : body.groups()) {
                if (row == null || isBlank(row.groupKey())
                    || isBlank(row.firstTeamId()) || isBlank(row.secondTeamId())) {
                    continue;
                }
                standings.put(row.groupKey(), new GroupStandingPayload(
                    row.groupKey(),
                    row.firstTeamId(),
                    row.secondTeamId(),
                    isBlank(row.thirdTeamId()) ? null : row.thirdTeamId()
                ));
            }
        }
        Object result = bus.handle(new ScoreGroupStandings(standings));
        ScoreGroupStandings.Result r = result instanceof ScoreGroupStandings.Result res
            ? res
            : new ScoreGroupStandings.Result(0, 0);
        return Map.of(
            "success", true,
            "scored", r.scored(),
            "failed", r.failed(),
            "groups", standings.size()
        );
    }

    /**
     * Scores every tournament-wide (global) prediction from the current
     * tournament's resolved outcomes (objective ones derived from matches /
     * players, jury awards read from the admin-entered awards). Idempotent:
     * re-running does not move points for unchanged outcomes. Returns the number
     * of predictions (re)scored across all leagues.
     */
    @PostMapping("/score-globals")
    public Map<String, Object> scoreGlobals() {
        Object result = bus.handle(new ScoreTournamentGlobals());
        int scored = result instanceof Integer i ? i : 0;
        return Map.of("success", true, "scored", scored);
    }

    /**
     * Scores the season-long globals of every league bound to a club
     * competition (PD / CL) from that competition's own outcomes: final-table
     * positions from the computed standings (only once the season is over),
     * Pichichi / top assister from the competition-scoped player stats, and for
     * Champions the cup outcomes (winner, runner-up, semifinalists, exact final
     * score). Jury/no-feed props (Zamora, UEFA Player of the Season, coach
     * sacked, MVP del mes) stay on {@code /resolve-season-prediction}.
     * Idempotent — safe to re-run.
     */
    @PostMapping("/score-club-globals/{competitionCode}")
    public Map<String, Object> scoreClubGlobals(@PathVariable String competitionCode) {
        Object result = bus.handle(new ScoreClubSeasonGlobals(competitionCode));
        int scored = result instanceof Integer i ? i : 0;
        return Map.of("success", true, "scored", scored, "competitionCode", competitionCode);
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    // --- Request DTOs ----------------------------------------------------------

    public record GroupStandingsRequest(List<GroupStandingRow> groups) {}

    public record GroupStandingRow(
        String groupKey,
        String firstTeamId,
        String secondTeamId,
        String thirdTeamId
    ) {}
}
