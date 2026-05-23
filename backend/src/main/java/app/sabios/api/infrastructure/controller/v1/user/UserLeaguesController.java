package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.core.league.application.query.LeagueSummaryView;
import app.sabios.core.league.application.query.MemberView;
import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.command.CustomizeLeague;
import app.sabios.core.league.domain.command.DeleteLeague;
import app.sabios.core.league.domain.command.JoinLeague;
import app.sabios.core.league.domain.command.KickMember;
import app.sabios.core.league.domain.command.LeaveLeague;
import app.sabios.core.league.domain.command.RenameLeague;
import app.sabios.core.league.infrastructure.domain.model.LeagueHibernateRepository;
import app.sabios.core.league.infrastructure.domain.model.MembershipHibernateRepository;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.user.application.EmailVerificationGuard;
import app.sabios.shared.ddd.CommandBus;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Thin user-facing controller for league CRUD-ish operations.
 *
 * <p>All mutations go through {@link CommandBus#handle(app.sabios.shared.ddd.Command)}.
 * Reads use the {@code Hibernate} repos directly (CQRS read seam).</p>
 *
 * <p>Endpoints that create or join state require a verified email
 * ({@link EmailVerificationGuard}) so we don't accept bookings from
 * unconfirmed accounts.</p>
 */
@RestController
@RequestMapping("/api/v1/user/leagues")
public class UserLeaguesController {

    private final CommandBus bus;
    private final Session session;
    private final LeagueHibernateRepository leagueRepository;
    private final MembershipHibernateRepository membershipRepository;
    private final EmailVerificationGuard emailVerification;
    private final AuditLog auditLog;

    public UserLeaguesController(
        CommandBus bus,
        Session session,
        LeagueHibernateRepository leagueRepository,
        MembershipHibernateRepository membershipRepository,
        EmailVerificationGuard emailVerification,
        AuditLog auditLog
    ) {
        this.bus = bus;
        this.session = session;
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
        this.emailVerification = emailVerification;
        this.auditLog = auditLog;
    }

    @GetMapping
    public List<LeagueSummaryView> list(HttpServletRequest request) {
        SessionUser me = session.me(request);
        return leagueRepository.findSummariesForUser(me.id());
    }

    @PostMapping("/create")
    public Object create(@Valid @RequestBody CreateLeagueRequest body, HttpServletRequest request) {
        SessionUser me = session.me(request);
        emailVerification.requireVerified(me.id());
        return bus.handle(new CreateLeague(
            body.id(), body.name(), me.id(), body.crestEmoji(), body.bannerColor()
        ));
    }

    @PostMapping("/join")
    public Object join(@Valid @RequestBody JoinLeagueRequest body, HttpServletRequest request) {
        SessionUser me = session.me(request);
        emailVerification.requireVerified(me.id());
        return bus.handle(new JoinLeague(
            UUID.randomUUID().toString(), body.inviteCode(), me.id()
        ));
    }

    @PostMapping("/{id}/rename")
    public Object rename(
        @PathVariable String id,
        @Valid @RequestBody RenameLeagueRequest body,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        return bus.handle(new RenameLeague(id, me.id(), body.name()));
    }

    @PostMapping("/{id}/customize")
    public Object customize(
        @PathVariable String id,
        @Valid @RequestBody CustomizeLeagueRequest body,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        return bus.handle(new CustomizeLeague(
            id, me.id(), body.crestEmoji(), body.bannerColor(), body.motto()
        ));
    }

    @PostMapping("/{id}/leave")
    public Object leave(@PathVariable String id, HttpServletRequest request) {
        SessionUser me = session.me(request);
        return bus.handle(new LeaveLeague(id, me.id()));
    }

    @PostMapping("/{id}/delete")
    public Object delete(@PathVariable String id, HttpServletRequest request) {
        SessionUser me = session.me(request);
        bus.handle(new DeleteLeague(id, me.id()));
        auditLog.record(AuditAction.LEAGUE_DELETED, "league:" + id, null, request);
        return java.util.Map.of("success", true);
    }

    @PostMapping("/{id}/kick/{memberId}")
    public Object kick(
        @PathVariable String id,
        @PathVariable String memberId,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        return bus.handle(new KickMember(id, me.id(), memberId));
    }

    @GetMapping("/{id}")
    public LeagueDetailResponse detail(@PathVariable String id, HttpServletRequest request) {
        SessionUser me = session.me(request);
        // Ownership check: only active members may see league details + invite code.
        // Without this gate, any authenticated user could enumerate league IDs and
        // retrieve invite codes, enabling unauthorized joins (IDOR).
        boolean isMember = membershipRepository.findByLeagueAndUser(id, me.id())
            .filter(m -> "active".equals(m.status().value()))
            .isPresent();
        if (!isMember) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN,
                "No eres miembro de esta liga."
            );
        }
        LeagueSummaryView summary = leagueRepository.findSummary(id);
        List<MemberView> members = membershipRepository.findMembersForLeague(id);
        return new LeagueDetailResponse(summary, members, summary.inviteCode);
    }

    // --- Request DTOs ----------------------------------------------------------

    public record CreateLeagueRequest(
        @NotBlank String id,
        @NotBlank @Size(min = 3, max = 30) String name,
        @Size(min = 1, max = 4) String crestEmoji,
        @Size(min = 4, max = 9) String bannerColor
    ) {}

    public record JoinLeagueRequest(
        @NotBlank @Size(min = 6, max = 6) String inviteCode
    ) {}

    public record RenameLeagueRequest(
        @NotBlank @Size(min = 3, max = 30) String name
    ) {}

    public record CustomizeLeagueRequest(
        @Size(min = 1, max = 4) String crestEmoji,
        @Size(min = 4, max = 9) String bannerColor,
        @Size(max = 80) String motto
    ) {}

    public record LeagueDetailResponse(
        LeagueSummaryView summary,
        List<MemberView> members,
        String inviteCode
    ) {}
}
