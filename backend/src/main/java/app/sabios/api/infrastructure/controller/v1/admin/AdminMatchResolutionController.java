package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.admin.application.query.PendingResolutionMatchView;
import app.sabios.core.admin.application.query.TournamentAwardView;
import app.sabios.core.admin.domain.command.CorrectMatchScore;
import app.sabios.core.admin.domain.command.ResolveMatch;
import app.sabios.core.admin.domain.command.SaveTournamentAwards;
import app.sabios.core.tournament.domain.model.award.TournamentAward;
import app.sabios.core.tournament.domain.model.award.TournamentAwardRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.player.Player;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandBus;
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
import java.util.Optional;

/**
 * Admin endpoints for match resolution and tournament awards.
 *
 * <p>Match resolution lets the admin attach data the API provider does not
 * supply (total cards and MOTM) to finished matches. Tournament awards are
 * set once at the end of the competition.</p>
 */
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminMatchResolutionController {

    private final CommandBus bus;
    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final TournamentRepository tournamentRepository;
    private final TournamentAwardRepository awardRepository;

    public AdminMatchResolutionController(CommandBus bus,
                                          MatchRepository matchRepository,
                                          TeamRepository teamRepository,
                                          PlayerRepository playerRepository,
                                          TournamentRepository tournamentRepository,
                                          TournamentAwardRepository awardRepository) {
        this.bus = bus;
        this.matchRepository = matchRepository;
        this.teamRepository = teamRepository;
        this.playerRepository = playerRepository;
        this.tournamentRepository = tournamentRepository;
        this.awardRepository = awardRepository;
    }

    // --- Match Resolution ------------------------------------------------------

    @GetMapping("/matches/pending-resolution")
    public List<PendingResolutionMatchView> pendingResolution() {
        return toViews(matchRepository.findPendingResolution());
    }

    /**
     * Lists ALL finished matches (not just those still pending cards/MOTM/
     * scorers) so the admin can score-correct any of them.
     */
    @GetMapping("/matches/finished")
    public List<PendingResolutionMatchView> finished() {
        return toViews(matchRepository.findFinished());
    }

    private List<PendingResolutionMatchView> toViews(List<Match> matches) {
        return matches.stream()
            .map(m -> {
                String homeName = teamRepository.findBy(m.homeTeamId())
                    .map(Team::name).orElse("?");
                String awayName = teamRepository.findBy(m.awayTeamId())
                    .map(Team::name).orElse("?");
                return new PendingResolutionMatchView(m, homeName, awayName);
            })
            .toList();
    }

    @PostMapping("/matches/{matchId}/resolve")
    public Map<String, Object> resolve(@PathVariable String matchId,
                                       @RequestBody ResolveMatchRequest body) {
        bus.handle(new ResolveMatch(matchId, body.totalCards(), body.motmPlayerId(),
            body.scorerPlayerIds(), body.assisterPlayerIds(), body.duration()));
        return Map.of("success", true);
    }

    /**
     * Sets or corrects the 90-minute score of an already-finished match. Re-runs
     * the finish pipeline so predictions are re-scored and the leaderboard
     * re-snapshotted. {@code winnerTeamId} and {@code duration}
     * ({@code extra_time} / {@code penalty_shootout}) are only needed for
     * knockout matches level on the 90-minute score.
     */
    @PostMapping("/matches/{matchId}/score")
    public Map<String, Object> correctScore(@PathVariable String matchId,
                                            @RequestBody CorrectScoreRequest body) {
        bus.handle(new CorrectMatchScore(matchId, body.homeGoals(), body.awayGoals(), body.winnerTeamId(), body.duration()));
        return Map.of("success", true);
    }

    /**
     * Returns players from both teams of the given match so the admin can
     * pick the MOTM from a dropdown.
     */
    @GetMapping("/matches/{matchId}/players")
    public List<MatchPlayerOption> matchPlayers(@PathVariable String matchId) {
        Match match = matchRepository.find(matchId);
        List<Player> homePlayers = playerRepository.findByTeam(match.homeTeamId());
        List<Player> awayPlayers = playerRepository.findByTeam(match.awayTeamId());

        String homeName = teamRepository.findBy(match.homeTeamId())
            .map(Team::name).orElse("?");
        String awayName = teamRepository.findBy(match.awayTeamId())
            .map(Team::name).orElse("?");

        var options = new java.util.ArrayList<MatchPlayerOption>();
        homePlayers.forEach(p -> options.add(new MatchPlayerOption(p.id(), p.name(), homeName)));
        awayPlayers.forEach(p -> options.add(new MatchPlayerOption(p.id(), p.name(), awayName)));
        return options;
    }

    // --- Tournament Awards -----------------------------------------------------

    @GetMapping("/tournament/awards")
    public TournamentAwardView getAwards() {
        return tournamentRepository.findCurrent()
            .flatMap(t -> awardRepository.findBy(t.id()))
            .map(TournamentAwardView::new)
            .orElseGet(TournamentAwardView::new);
    }

    @PostMapping("/tournament/awards")
    public Map<String, Object> saveAwards(@RequestBody SaveTournamentAwardsRequest body) {
        bus.handle(new SaveTournamentAwards(
            body.mvpPlayerId(),
            body.silverBallPlayerId(),
            body.bestYoungPlayerId(),
            body.goldenGlovePlayerId(),
            body.thirdPlaceTeamId(),
            body.topScorerPlayerId(),
            body.topAssisterPlayerId(),
            body.topScorerTeamId()
        ));
        return Map.of("success", true);
    }

    // --- Request DTOs ----------------------------------------------------------

    public record ResolveMatchRequest(Integer totalCards, String motmPlayerId,
                                      List<String> scorerPlayerIds, List<String> assisterPlayerIds,
                                      String duration) {}

    public record CorrectScoreRequest(Integer homeGoals, Integer awayGoals, String winnerTeamId, String duration) {}

    public record SaveTournamentAwardsRequest(
        String mvpPlayerId,
        String silverBallPlayerId,
        String bestYoungPlayerId,
        String goldenGlovePlayerId,
        String thirdPlaceTeamId,
        String topScorerPlayerId,
        String topAssisterPlayerId,
        String topScorerTeamId
    ) {}

    public record MatchPlayerOption(String id, String name, String teamName) {}
}
