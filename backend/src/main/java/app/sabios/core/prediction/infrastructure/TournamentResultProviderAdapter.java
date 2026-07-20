package app.sabios.core.prediction.infrastructure;

import app.sabios.core.prediction.application.scoring.ResolvedTournamentResult;
import app.sabios.core.prediction.application.scoring.TournamentResultProvider;
import app.sabios.core.tournament.domain.model.award.TournamentAward;
import app.sabios.core.tournament.domain.model.award.TournamentAwardRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.player.Player;
import app.sabios.core.tournament.domain.model.player.PlayerRepository;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Adapter backing the prediction-owned {@link TournamentResultProvider} port
 * with the canonical tournament read-models.
 *
 * <p>Objective outcomes are derived from resolved matches/players; jury awards
 * are read from {@link TournamentAward}. Anything not resolvable yet is left
 * {@code null} so its prediction type is skipped rather than scored as a miss.
 *
 * <p>Lives in the prediction context (not tournament) to keep the dependency
 * direction strict: tournament never imports prediction, but prediction may
 * read tournament read-models.
 */
@Component
public class TournamentResultProviderAdapter implements TournamentResultProvider {

    private final MatchRepository matches;
    private final PlayerRepository players;
    private final TournamentAwardRepository awards;
    private final TournamentRepository tournaments;

    public TournamentResultProviderAdapter(
        MatchRepository matches,
        PlayerRepository players,
        TournamentAwardRepository awards,
        TournamentRepository tournaments
    ) {
        this.matches = matches;
        this.players = players;
        this.awards = awards;
        this.tournaments = tournaments;
    }

    @Override
    public ResolvedTournamentResult resolve() {
        List<Match> all = matches.all();

        // --- Final: finalists, winner, final score -----------------------------
        // Locate the final fixture regardless of whether it has been played yet.
        Match finalMatch = all.stream()
            .filter(m -> m.stage() != null && m.stage().isFinal())
            .findFirst()
            .orElse(null);

        String winnerTeamId = null;
        Set<String> finalists = null;
        Integer finalHomeGoals = null;
        Integer finalAwayGoals = null;
        if (finalMatch != null) {
            // Finalists are known as soon as both teams are assigned to the final
            // fixture — i.e. once the semi-finals are resolved, before the final
            // itself is played.
            Set<String> pair = teamSet(finalMatch.homeTeamId(), finalMatch.awayTeamId());
            if (pair.size() == 2) finalists = pair;
            // Winner and exact score only exist once the final has been played.
            if (finalMatch.status() != null && finalMatch.status().isFinished()) {
                winnerTeamId = finalMatch.winnerTeamId();
                finalHomeGoals = finalMatch.homeGoals();
                finalAwayGoals = finalMatch.awayGoals();
            }
        }

        // --- Semifinalists: the teams contesting the semi-final fixtures --------
        Set<String> semifinalists = new LinkedHashSet<>();
        for (Match m : all) {
            if (m.stage() != null && m.stage().isSemi()) {
                addIfPresent(semifinalists, m.homeTeamId());
                addIfPresent(semifinalists, m.awayTeamId());
            }
        }
        if (semifinalists.isEmpty()) semifinalists = null;

        // --- Top scorer / assister (derived from synced stats) -----------------
        // Only resolvable once the final is played: the goal/assist tallies keep
        // moving until the last match, so an earlier scoring pass would freeze a
        // provisional leader as the final truth.
        boolean tournamentDecided = finalMatch != null
            && finalMatch.status() != null && finalMatch.status().isFinished();

        String topScorerPlayerId = null;
        String topScorerTeamId = null;
        String topAssisterPlayerId = null;
        if (tournamentDecided) {
            Player topScorer = firstOrNull(players.topScorers(1));
            if (topScorer != null && topScorer.tournamentGoals() > 0) {
                topScorerPlayerId = topScorer.id();
                topScorerTeamId = topScorer.teamId();
            }

            Player topAssister = firstOrNull(players.topAssisters(1));
            if (topAssister != null && topAssister.tournamentAssists() > 0) {
                topAssisterPlayerId = topAssister.id();
            }
        }

        // --- Jury awards + manual overrides (admin-entered) --------------------
        String mvpPlayerId = null;
        String goldenGlovePlayerId = null;
        String silverBallPlayerId = null;
        String bestYoungPlayerId = null;
        String thirdPlaceTeamId = null;
        Optional<TournamentAward> award = tournaments.findCurrent()
            .map(Tournament::id)
            .flatMap(awards::findBy);
        if (award.isPresent()) {
            TournamentAward a = award.get();
            mvpPlayerId = a.mvpPlayerId();
            goldenGlovePlayerId = a.goldenGlovePlayerId();
            silverBallPlayerId = a.silverBallPlayerId();
            bestYoungPlayerId = a.bestYoungPlayerId();
            thirdPlaceTeamId = a.thirdPlaceTeamId();
            // A non-blank manual override wins over the derived value; blank falls
            // back to the feed.
            topScorerPlayerId = firstNonBlank(a.topScorerPlayerId(), topScorerPlayerId);
            topScorerTeamId = firstNonBlank(a.topScorerTeamId(), topScorerTeamId);
            topAssisterPlayerId = firstNonBlank(a.topAssisterPlayerId(), topAssisterPlayerId);
        }

        return new ResolvedTournamentResult(
            winnerTeamId, finalists, semifinalists, finalHomeGoals, finalAwayGoals,
            topScorerPlayerId, topScorerTeamId, topAssisterPlayerId,
            mvpPlayerId, goldenGlovePlayerId, silverBallPlayerId, bestYoungPlayerId, thirdPlaceTeamId
        );
    }

    private static Set<String> teamSet(String... ids) {
        Set<String> set = new LinkedHashSet<>();
        for (String id : ids) addIfPresent(set, id);
        return set;
    }

    /** Returns {@code override} if non-blank, otherwise {@code derived}. */
    private static String firstNonBlank(String override, String derived) {
        return (override != null && !override.isBlank()) ? override : derived;
    }

    private static void addIfPresent(Set<String> set, String id) {
        if (id != null && !id.isBlank()) set.add(id);
    }

    private static Player firstOrNull(List<Player> list) {
        return list == null || list.isEmpty() ? null : list.get(0);
    }
}
