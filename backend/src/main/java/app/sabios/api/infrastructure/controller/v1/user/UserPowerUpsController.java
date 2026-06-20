package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.league.application.MembershipGuard;
import app.sabios.core.powerup.domain.command.ActivateDoubleOrNothing;
import app.sabios.core.powerup.domain.command.ActivateShield;
import app.sabios.core.powerup.domain.command.PaidPlaceAfterLock;
import app.sabios.core.powerup.domain.command.RepickAfterLock;
import app.sabios.core.powerup.domain.command.RevealRivalPick;
import app.sabios.core.powerup.domain.command.SabotagePrediction;
import app.sabios.core.user.application.EmailVerificationGuard;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * User-facing power-ups controller. Thin: resolve the actor from the session,
 * guard membership + verified email, then one-line {@code bus.handle(...)}.
 *
 * <ul>
 *   <li>{@code POST /sabotage} → change a league-mate's match prediction.</li>
 *   <li>{@code POST /shield}   → protect your own prediction.</li>
 *   <li>{@code POST /repick}   → change your own MVP/scorer after the jornada started.</li>
 *   <li>{@code POST /paid-place} → PLACE a forgotten match pick into a locked jornada (repesca).</li>
 *   <li>{@code POST /double-or-nothing} → stake ×2 on your own match prop.</li>
 *   <li>{@code POST /spy}      → reveal a rival's pick before kickoff.</li>
 * </ul>
 *
 * <p>The coins debit + the prediction mutation happen AFTER_COMMIT in the
 * power-up context; these endpoints only validate + record the usage.</p>
 */
@RestController
@RequestMapping("/api/v1/user/powerups")
public class UserPowerUpsController {

    private final CommandBus bus;
    private final Session session;
    private final EmailVerificationGuard emailVerification;
    private final MembershipGuard membershipGuard;

    public UserPowerUpsController(CommandBus bus,
                                 Session session,
                                 EmailVerificationGuard emailVerification,
                                 MembershipGuard membershipGuard) {
        this.bus = bus;
        this.session = session;
        this.emailVerification = emailVerification;
        this.membershipGuard = membershipGuard;
    }

    @PostMapping("/sabotage")
    public Object sabotage(@Valid @RequestBody SabotageRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        emailVerification.requireVerified(me.id());
        membershipGuard.requireActiveMember(request.leagueId(), me.id());
        return bus.handle(request.toCommand(me.id()));
    }

    @PostMapping("/shield")
    public Object shield(@Valid @RequestBody ShieldRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        emailVerification.requireVerified(me.id());
        membershipGuard.requireActiveMember(request.leagueId(), me.id());
        return bus.handle(request.toCommand(me.id()));
    }

    @PostMapping("/repick")
    public Object repick(@Valid @RequestBody RepickRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        emailVerification.requireVerified(me.id());
        membershipGuard.requireActiveMember(request.leagueId(), me.id());
        return bus.handle(request.toCommand(me.id()));
    }

    @PostMapping("/paid-place")
    public Object paidPlace(@Valid @RequestBody PaidPlaceRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        emailVerification.requireVerified(me.id());
        membershipGuard.requireActiveMember(request.leagueId(), me.id());
        return bus.handle(request.toCommand(me.id()));
    }

    @PostMapping("/double-or-nothing")
    public Object doubleOrNothing(@Valid @RequestBody DoubleOrNothingRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        emailVerification.requireVerified(me.id());
        membershipGuard.requireActiveMember(request.leagueId(), me.id());
        return bus.handle(request.toCommand(me.id()));
    }

    @PostMapping("/spy")
    public Object spy(@Valid @RequestBody SpyRequest request, HttpServletRequest http) {
        SessionUser me = session.me(http);
        emailVerification.requireVerified(me.id());
        membershipGuard.requireActiveMember(request.leagueId(), me.id());
        return bus.handle(request.toCommand(me.id()));
    }

    // --- Request DTOs ----------------------------------------------------------

    public record SabotageRequest(
        @NotBlank String id,
        @NotBlank String leagueId,
        @NotBlank String victimUserId,
        @NotBlank String targetPredictionId,
        @NotBlank String newPayloadJson
    ) {
        public SabotagePrediction toCommand(String actorUserId) {
            return new SabotagePrediction(id, actorUserId, leagueId, victimUserId, targetPredictionId, newPayloadJson);
        }
    }

    public record ShieldRequest(
        @NotBlank String id,
        @NotBlank String leagueId,
        @NotBlank String targetPredictionId
    ) {
        public ActivateShield toCommand(String userId) {
            return new ActivateShield(id, userId, leagueId, targetPredictionId);
        }
    }

    public record RepickRequest(
        @NotBlank String id,
        @NotBlank String leagueId,
        @NotBlank String targetPredictionId,
        @NotBlank String newPayloadJson
    ) {
        public RepickAfterLock toCommand(String userId) {
            return new RepickAfterLock(id, userId, leagueId, targetPredictionId, newPayloadJson);
        }
    }

    public record PaidPlaceRequest(
        @NotBlank String id,
        @NotBlank String leagueId,
        @NotBlank String matchId,
        @NotBlank String type,
        @NotBlank String payloadJson
    ) {
        public PaidPlaceAfterLock toCommand(String userId) {
            return new PaidPlaceAfterLock(id, userId, leagueId, matchId, type, payloadJson);
        }
    }

    public record DoubleOrNothingRequest(
        @NotBlank String id,
        @NotBlank String leagueId,
        @NotBlank String targetPredictionId
    ) {
        public ActivateDoubleOrNothing toCommand(String userId) {
            return new ActivateDoubleOrNothing(id, userId, leagueId, targetPredictionId);
        }
    }

    public record SpyRequest(
        @NotBlank String id,
        @NotBlank String leagueId,
        @NotBlank String victimUserId,
        @NotBlank String targetPredictionId
    ) {
        public RevealRivalPick toCommand(String actorUserId) {
            return new RevealRivalPick(id, actorUserId, leagueId, victimUserId, targetPredictionId);
        }
    }
}
