package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.application.query.MatchPredictionView;
import app.sabios.core.prediction.application.query.PredictionView;
import app.sabios.core.prediction.domain.command.MarkJokerOnPrediction;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

/**
 * User-facing predictions controller.
 *
 * <ul>
 *   <li>{@code GET /{leagueId}} → list my predictions in the league.</li>
 *   <li>{@code POST /place} → upsert one prediction (handler decides
 *       create-vs-update by the unique slot).</li>
 *   <li>{@code POST /joker/{leagueId}/{predictionId}} → flag joker (PRO).</li>
 *   <li>{@code GET /leaderboard/{leagueId}} → enriched leaderboard with
 *       positions.</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/user/predictions")
public class UserPredictionsController {

    private final CommandBus bus;
    private final PredictionRepository repository;
    private final MatchRepository matches;
    private final Session session;

    public UserPredictionsController(
        CommandBus bus,
        PredictionRepository repository,
        MatchRepository matches,
        Session session
    ) {
        this.bus = bus;
        this.repository = repository;
        this.matches = matches;
        this.session = session;
    }

    @GetMapping("/{leagueId}")
    public List<PredictionView> myPredictions(@PathVariable String leagueId, HttpServletRequest request) {
        SessionUser me = session.me(request);
        return repository.findByUserAndLeague(me.id(), leagueId).stream()
            .map(PredictionView::new)
            .toList();
    }

    @PostMapping("/place")
    public java.util.Map<String, Object> place(@Valid @RequestBody PlacePredictionRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        Object result = bus.handle(request.toCommand(me.id()));
        return java.util.Map.of("success", true, "id", result == null ? request.id() : result.toString());
    }

    @PostMapping("/joker/{leagueId}/{predictionId}")
    public java.util.Map<String, Object> joker(
        @PathVariable String leagueId,
        @PathVariable String predictionId,
        HttpServletRequest http
    ) {
        // TODO(merge): gate this endpoint on Liga PRO entitlement
        //              (the entitlement context belongs to another agent).
        SessionUser me = session.me(http);
        bus.handle(new MarkJokerOnPrediction(predictionId, me.id(), leagueId));
        return java.util.Map.of("success", true);
    }

    /**
     * All match_exact predictions in {@code leagueId} for the given {@code matchId}.
     * Before kickoff the response only includes the caller's own pick (to avoid
     * spoiling others). After kickoff the full list is returned.
     */
    @GetMapping("/league/{leagueId}/match/{matchId}")
    public java.util.Map<String, Object> matchPredictions(
        @PathVariable String leagueId,
        @PathVariable String matchId,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        Match match = matches.find(matchId);
        boolean locked = match.kickoffAt() != null && !match.kickoffAt().isAfter(java.time.LocalDateTime.now());

        List<MatchPredictionView> all = repository.findMatchExactByLeagueAndMatch(leagueId, matchId);
        List<MatchPredictionView> visible = locked
            ? all
            : all.stream().filter(p -> me.id().equals(p.userId())).toList();

        return java.util.Map.of(
            "locked", locked,
            "predictions", visible
        );
    }

    @GetMapping("/leaderboard/{leagueId}")
    public List<LeaderboardEntry> leaderboard(@PathVariable String leagueId) {
        List<LeaderboardEntry> rows = repository.leaderboard(leagueId);
        // Assign positions: rows are already sorted by points desc from the HQL.
        List<LeaderboardEntry> enriched = new ArrayList<>(rows.size());
        int position = 0;
        Long previousPoints = null;
        int rank = 0;
        for (LeaderboardEntry row : rows) {
            position++;
            long rowPoints = row.points == null ? 0L : row.points;
            if (previousPoints == null || rowPoints != previousPoints) {
                rank = position;
                previousPoints = rowPoints;
            }
            row.position = rank;
            // TODO(merge): enrich row.displayName from the user context.
            enriched.add(row);
        }
        return enriched;
    }

    // --- Request DTOs ----------------------------------------------------------

    public record PlacePredictionRequest(
        @NotBlank String id,
        @NotBlank String leagueId,
        @NotBlank String type,
        String targetId,
        @NotBlank String payloadJson,
        boolean isJoker
    ) {
        public PlacePrediction toCommand(String userId) {
            return new PlacePrediction(id, userId, leagueId, type, targetId, payloadJson, isJoker);
        }
    }
}
