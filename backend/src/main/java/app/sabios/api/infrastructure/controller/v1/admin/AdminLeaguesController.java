package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.admin.application.query.AdminLeagueView;
import app.sabios.core.admin.application.query.AdminPageResponse;
import app.sabios.core.admin.domain.command.ForceDeleteLeague;
import app.sabios.core.admin.domain.command.SetLeagueTier;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.core.league.infrastructure.domain.model.LeagueHibernateRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
 * set tier.
 */
@RestController
@RequestMapping("/api/v1/admin/leagues")
@PreAuthorize("hasRole('ADMIN')")
public class AdminLeaguesController {

    private static final Set<String> ALLOWED_TIERS =
        Set.of(LeagueTier.FREE, LeagueTier.PRO, LeagueTier.PLATINUM);

    private final CommandBus bus;
    private final LeagueHibernateRepository leagueRepository;

    public AdminLeaguesController(CommandBus bus, LeagueHibernateRepository leagueRepository) {
        this.bus = bus;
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
}
