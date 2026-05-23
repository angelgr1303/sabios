package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.admin.application.query.AdminLeagueView;
import app.sabios.core.admin.application.query.AdminPageResponse;
import app.sabios.core.admin.domain.command.ForceDeleteLeague;
import app.sabios.core.admin.domain.command.SetLeagueTier;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.core.league.infrastructure.domain.model.LeagueHibernateRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Admin Ligas endpoints. Search + paginate leagues, force-delete, manually
 * set tier. Also exposes a create endpoint so the admin UI (which the
 * RouteGenerator role-prefixes to /admin) can still create a league for
 * the calling admin without falling back to the /user namespace.
 */
@RestController
@RequestMapping("/api/v1/admin/leagues")
@PreAuthorize("hasRole('ADMIN')")
public class AdminLeaguesController {

    private static final Set<String> ALLOWED_TIERS =
        Set.of(LeagueTier.FREE, LeagueTier.PRO, LeagueTier.PLATINUM);

    private final CommandBus bus;
    private final Session session;
    private final LeagueHibernateRepository leagueRepository;

    public AdminLeaguesController(
        CommandBus bus,
        Session session,
        LeagueHibernateRepository leagueRepository
    ) {
        this.bus = bus;
        this.session = session;
        this.leagueRepository = leagueRepository;
    }

    @GetMapping
    public AdminPageResponse<AdminLeagueView> list(
        @RequestParam(value = "q", required = false) String q,
        @RequestParam(value = "tier", required = false) String tier,
        @RequestParam(value = "page", defaultValue = "0") int page,
        @RequestParam(value = "size", defaultValue = "25") int size
    ) {
        String tierFilter = (tier == null || tier.isBlank() || !ALLOWED_TIERS.contains(tier)) ? null : tier;
        List<AdminLeagueView> rows = leagueRepository.findAdminPage(q, tierFilter, page, size);
        long total = leagueRepository.countAdminPage(q, tierFilter);
        return new AdminPageResponse<>(rows, total, page, size);
    }

    @PostMapping("/create")
    public Object create(@Valid @RequestBody CreateLeagueRequest body, HttpServletRequest request) {
        // Admins can create a league for themselves without the email-
        // verification gate that the /user/leagues/create endpoint applies.
        SessionUser me = session.me(request);
        return bus.handle(new CreateLeague(
            body.id(), body.name(), me.id(), body.crestEmoji(), body.bannerColor()
        ));
    }

    @PostMapping("/{id}/force-delete")
    public Map<String, Object> forceDelete(@PathVariable String id) {
        bus.handle(new ForceDeleteLeague(id));
        return Map.of("success", true);
    }

    @PostMapping("/{id}/set-tier")
    public Map<String, Object> setTier(@PathVariable String id, @Valid @RequestBody SetTierRequest body) {
        if (!ALLOWED_TIERS.contains(body.tier())) {
            throw new IllegalArgumentException("Invalid tier: " + body.tier());
        }
        bus.handle(new SetLeagueTier(id, body.tier()));
        return Map.of("success", true, "tier", body.tier());
    }

    public record SetTierRequest(@NotBlank String tier) {}

    public record CreateLeagueRequest(
        @NotBlank String id,
        @NotBlank @Size(min = 3, max = 30) String name,
        @Size(min = 1, max = 4) String crestEmoji,
        @Size(min = 4, max = 9) String bannerColor
    ) {}
}
