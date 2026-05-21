package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.prediction.application.query.LeaderboardEntry;
import app.sabios.core.prediction.application.query.MatchPredictionView;
import app.sabios.core.prediction.application.query.PredictionView;
import app.sabios.core.prediction.domain.command.MarkJokerOnPrediction;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.infrastructure.domain.model.PredictionHibernateRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.user.application.EmailVerificationGuard;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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
    private final PredictionHibernateRepository predictionsImpl;
    private final MatchRepository matches;
    private final Session session;
    private final EmailVerificationGuard emailVerification;

    public UserPredictionsController(
        CommandBus bus,
        PredictionRepository repository,
        PredictionHibernateRepository predictionsImpl,
        MatchRepository matches,
        Session session,
        EmailVerificationGuard emailVerification
    ) {
        this.bus = bus;
        this.repository = repository;
        this.predictionsImpl = predictionsImpl;
        this.matches = matches;
        this.session = session;
        this.emailVerification = emailVerification;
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
        emailVerification.requireVerified(me.id());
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

    /**
     * Paginated leaderboard.
     *
     * <p>Returns {@code {rows, total, page, size}}. Defaults to
     * {@code page=0,size=50} so existing clients that don't send the params
     * still get the same first-page slice they used to receive.</p>
     *
     * <p>Rows are projected with displayName in a single JPQL query (no N+1)
     * and ranked here so ties share the same position number.</p>
     */
    @GetMapping("/leaderboard/{leagueId}")
    public java.util.Map<String, Object> leaderboard(
        @PathVariable String leagueId,
        @RequestParam(name = "page", required = false, defaultValue = "0") int page,
        @RequestParam(name = "size", required = false, defaultValue = "50") int size
    ) {
        int safeSize = Math.min(Math.max(1, size), 200);
        int safePage = Math.max(0, page);

        long total = predictionsImpl.leaderboardCount(leagueId);
        List<LeaderboardEntry> rows = predictionsImpl.leaderboardPage(leagueId, safePage, safeSize);

        // Assign positions: rows are sorted by points desc by the HQL.
        // For pages > 0 we offset the rank by the page start so the FE never
        // displays "1, 2, 3" on page 2.
        List<LeaderboardEntry> enriched = new ArrayList<>(rows.size());
        int position = safePage * safeSize;
        Long previousPoints = null;
        int rank = position;
        for (LeaderboardEntry row : rows) {
            position++;
            long rowPoints = row.points == null ? 0L : row.points;
            if (previousPoints == null || rowPoints != previousPoints) {
                rank = position;
                previousPoints = rowPoints;
            }
            row.position = rank;
            enriched.add(row);
        }

        return java.util.Map.of(
            "rows", enriched,
            "total", total,
            "page", safePage,
            "size", safeSize
        );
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
