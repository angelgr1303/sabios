package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.admin.application.query.AdminStatsView;
import app.sabios.core.admin.application.service.AdminStatsService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin dashboard KPIs. Gated by {@code hasRole('ADMIN')} on top of the
 * URL-pattern restriction in {@code SecurityConfiguration}.
 */
@RestController
@RequestMapping("/api/v1/admin/stats")
@PreAuthorize("hasRole('ADMIN')")
public class AdminStatsController {

    private final AdminStatsService statsService;

    public AdminStatsController(AdminStatsService statsService) {
        this.statsService = statsService;
    }

    @GetMapping
    public AdminStatsView stats() {
        return statsService.compute();
    }
}
