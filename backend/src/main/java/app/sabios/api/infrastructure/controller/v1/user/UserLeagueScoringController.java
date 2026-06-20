package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.query.ScoringRuleCatalog;
import app.sabios.core.prediction.application.query.ScoringRuleView;
import app.sabios.core.prediction.domain.command.UpsertLeagueScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRule;
import app.sabios.core.prediction.domain.model.LeagueScoringRuleRepository;
import app.sabios.core.prediction.domain.model.ScoringRule;
import app.sabios.core.prediction.domain.model.ScoringRuleRepository;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.league.application.MembershipGuard;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Per-league scoring rules. {@code GET} is open to any member; {@code POST}
 * is enforced as Platinum + owner inside the handler.
 */
@RestController
@RequestMapping("/api/v1/user/leagues/{leagueId}/scoring")
public class UserLeagueScoringController {

    private final ScoringRuleRepository defaults;
    private final LeagueScoringRuleRepository overrides;
    private final CommandBus bus;
    private final Session session;
    private final MembershipGuard membershipGuard;
    private final LeagueCompetition competition;

    public UserLeagueScoringController(
        ScoringRuleRepository defaults,
        LeagueScoringRuleRepository overrides,
        CommandBus bus,
        Session session,
        MembershipGuard membershipGuard,
        LeagueCompetition competition
    ) {
        this.defaults = defaults;
        this.overrides = overrides;
        this.bus = bus;
        this.session = session;
        this.membershipGuard = membershipGuard;
        this.competition = competition;
    }

    @GetMapping("/rules")
    public List<ScoringRuleView> rules(@PathVariable String leagueId, HttpServletRequest request) {
        SessionUser me = session.me(request);
        membershipGuard.requireActiveMember(leagueId, me.id());
        Map<String, Integer> base = defaults.all().stream()
            .collect(Collectors.toMap(ScoringRule::ruleKey, ScoringRule::points));
        Map<String, Integer> overlay = overrides.findByLeague(leagueId).stream()
            .collect(Collectors.toMap(LeagueScoringRule::ruleKey, LeagueScoringRule::points));

        // Only the rules relevant to THIS league's competition (WC vs club);
        // Champions/LaLiga get the club set, World Cup gets the WC set.
        List<ScoringRuleView> out = new ArrayList<>();
        ScoringRuleCatalog.forFormat(competition.format(leagueId)).forEach((key, meta) -> {
            Integer override = overlay.get(key);
            int points = override != null ? override : base.getOrDefault(key, 0);
            out.add(new ScoringRuleView(key, points, override != null, meta[0], meta[1]));
        });
        return out;
    }

    @PostMapping("/rules")
    public Object upsert(@PathVariable String leagueId,
                         @Valid @RequestBody UpsertScoringRuleRequest body,
                         HttpServletRequest request) {
        String userId = session.me(request).id();
        return bus.handle(new UpsertLeagueScoringRule(
            UUID.randomUUID().toString(),
            leagueId,
            userId,
            body.ruleKey(),
            body.points()
        ));
    }

    public record UpsertScoringRuleRequest(
        @NotBlank String ruleKey,
        @Min(0) int points
    ) {}
}
