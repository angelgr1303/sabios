package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.league.application.MembershipGuard;
import app.sabios.core.prediction.application.query.reaction.ReactionView;
import app.sabios.core.prediction.domain.command.reaction.AddReaction;
import app.sabios.core.prediction.domain.command.reaction.RemoveReaction;
import app.sabios.core.prediction.domain.model.reaction.Reaction;
import app.sabios.core.prediction.domain.model.reaction.ReactionRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * User-facing reactions controller.
 *
 * <ul>
 *   <li>{@code POST /}            → add or update a reaction.</li>
 *   <li>{@code DELETE /{predictionId}} → remove the user's reaction on that prediction.</li>
 *   <li>{@code GET /{leagueId}/{matchId}} → all reactions for predictions of a match in a league.</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/user/reactions")
public class UserReactionsController {

    private final CommandBus bus;
    private final ReactionRepository reactionRepository;
    private final UserRepository userRepository;
    private final Session session;
    private final MembershipGuard membershipGuard;

    public UserReactionsController(
        CommandBus bus,
        ReactionRepository reactionRepository,
        UserRepository userRepository,
        Session session,
        MembershipGuard membershipGuard
    ) {
        this.bus = bus;
        this.reactionRepository = reactionRepository;
        this.userRepository = userRepository;
        this.session = session;
        this.membershipGuard = membershipGuard;
    }

    @PostMapping
    public Map<String, Object> add(@Valid @RequestBody AddReactionRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        Object result = bus.handle(request.toCommand(me.id()));
        return Map.of("success", true, "id", result == null ? "" : result.toString());
    }

    @DeleteMapping("/{predictionId}")
    public Map<String, Object> remove(
        @PathVariable String predictionId,
        @RequestParam(name = "leagueId") String leagueId,
        HttpServletRequest http
    ) {
        SessionUser me = session.me(http);
        membershipGuard.requireActiveMember(leagueId, me.id());
        bus.handle(new RemoveReaction(predictionId, me.id()));
        return Map.of("success", true);
    }

    /**
     * Returns all reactions for predictions of a given match in a league,
     * grouped by predictionId.
     */
    @GetMapping("/{leagueId}/{matchId}")
    public Map<String, List<ReactionView>> forMatch(
        @PathVariable String leagueId,
        @PathVariable String matchId,
        HttpServletRequest http
    ) {
        SessionUser me = session.me(http);
        membershipGuard.requireActiveMember(leagueId, me.id());

        List<Reaction> reactions = reactionRepository.findByLeagueAndTarget(leagueId, matchId);

        // Group by predictionId, enriching each with user profile info.
        Map<String, List<ReactionView>> grouped = new LinkedHashMap<>();
        for (Reaction r : reactions) {
            User user = userRepository.findBy(r.userId()).orElse(null);
            String displayName = user != null ? user.displayName() : "Sabio";
            String avatarUrl = user != null ? user.avatarUrl() : null;

            ReactionView view = new ReactionView(
                r.id(), r.predictionId(), r.userId(),
                displayName, avatarUrl, r.emoji()
            );
            grouped.computeIfAbsent(r.predictionId(), k -> new ArrayList<>()).add(view);
        }
        return grouped;
    }

    // --- Request DTO ---

    public record AddReactionRequest(
        @NotBlank String id,
        @NotBlank String predictionId,
        @NotBlank String leagueId,
        String targetId,
        @NotBlank String emoji
    ) {
        public AddReaction toCommand(String userId) {
            return new AddReaction(id, predictionId, userId, leagueId, targetId, emoji);
        }
    }
}
