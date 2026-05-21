package app.sabios.api.infrastructure.controller.v1.publicController;

import app.sabios.core.tournament.application.query.MatchView;
import app.sabios.core.tournament.application.query.PlayerView;
import app.sabios.core.tournament.application.query.TeamView;
import app.sabios.core.tournament.application.query.TournamentView;
import app.sabios.core.tournament.infrastructure.domain.model.match.MatchHibernateRepository;
import app.sabios.core.tournament.infrastructure.domain.model.player.PlayerHibernateRepository;
import app.sabios.core.tournament.infrastructure.domain.model.team.TeamHibernateRepository;
import app.sabios.core.tournament.infrastructure.domain.model.tournament.TournamentHibernateRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Read-only public access to the tournament dataset (no auth required).
 *
 * <p>All endpoints serve view models projected via HQL — entities are not
 * exposed.
 */
@RestController
@RequestMapping("/api/v1/public")
public class PublicTournamentController {

    private final TournamentHibernateRepository tournaments;
    private final TeamHibernateRepository teams;
    private final PlayerHibernateRepository players;
    private final MatchHibernateRepository matches;

    public PublicTournamentController(TournamentHibernateRepository tournaments,
                                      TeamHibernateRepository teams,
                                      PlayerHibernateRepository players,
                                      MatchHibernateRepository matches) {
        this.tournaments = tournaments;
        this.teams = teams;
        this.players = players;
        this.matches = matches;
    }

    @GetMapping("/tournament")
    public ResponseEntity<TournamentView> tournament() {
        return tournaments.currentAsView()
            .map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/teams")
    public List<TeamView> allTeams() {
        return teams.allAsView();
    }

    @GetMapping("/teams/group/{groupKey}")
    public List<TeamView> teamsByGroup(@PathVariable String groupKey) {
        return teams.findByGroupAsView(groupKey);
    }

    @GetMapping("/teams/{id}")
    public TeamView teamById(@PathVariable String id) {
        return teams.findAsView(id);
    }

    @GetMapping("/players")
    public List<PlayerView> playersByTeam(@RequestParam(required = false) String teamId) {
        if (teamId == null || teamId.isBlank()) {
            return players.allAsView();
        }
        return players.findByTeamAsView(teamId);
    }

    @GetMapping("/matches")
    public List<MatchView> matches(
        @RequestParam(required = false) String matchday,
        @RequestParam(required = false) String status,
        @RequestParam(required = false) String teamId
    ) {
        return matches.findFilteredAsView(matchday, status, teamId);
    }

    @GetMapping("/matches/{id}")
    public MatchView matchById(@PathVariable String id) {
        return matches.findAsView(id);
    }
}
