package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.prediction.application.query.stats.UserLeagueStatsView;
import app.sabios.core.prediction.application.query.stats.UserStatsQueryService;
import app.sabios.core.prediction.application.query.stats.UserStatsView;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Returns global and per-league statistics for the current user.
 */
@RestController
@RequestMapping("/api/v1/user/me/stats")
public class UserStatsController {

    private final UserStatsQueryService statsQueryService;
    private final Session session;

    public UserStatsController(UserStatsQueryService statsQueryService, Session session) {
        this.statsQueryService = statsQueryService;
        this.session = session;
    }

    @GetMapping
    public Map<String, Object> getStats(HttpServletRequest request) {
        SessionUser me = session.me(request);
        UserStatsView global = statsQueryService.getGlobalStats(me.id());
        List<UserLeagueStatsView> leagues = statsQueryService.getLeagueStats(me.id());
        return Map.of("global", global, "leagues", leagues);
    }
}
