package app.sabios.core.prediction.infrastructure;

import app.sabios.core.prediction.application.scoring.ResolvedTournamentResult;
import app.sabios.core.prediction.application.scoring.TournamentResultProvider;
import app.sabios.core.tournament.domain.model.award.TournamentAward;
import app.sabios.core.tournament.domain.model.award.TournamentAwardRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStat;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStatRepository;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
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
 * <p>Everything is scoped to the current tournament's competition (WC): with
 * PD/CL fixtures coexisting in the match table, an unscoped scan could pick a
 * club competition's final as "the" final, and the unscoped player tallies mix
 * every competition's goals. Matches are filtered by competition code and the
 * top scorer / assister come from the competition-scoped
 * {@link PlayerCompetitionStat} rows (populated by the scorers sync; until a
 * sync runs they are empty and the outcome simply stays unresolved — the
 * admin's {@link TournamentAward} override remains the manual escape hatch).
 *
 * <p>Lives in the prediction context (not tournament) to keep the dependency
 * direction strict: tournament never imports prediction, but prediction may
 * read tournament read-models.
 */
@Component
public class TournamentResultProviderAdapter implements TournamentResultProvider {

    /** Legacy fallback when the tournament row predates {@code competitionCode}. */
    private static final String DEFAULT_COMPETITION = "WC";

    private final MatchRepository matches;
    private final PlayerCompetitionStatRepository playerStats;
    private final TournamentAwardRepository awards;
    private final TournamentRepository tournaments;

    public TournamentResultProviderAdapter(
        MatchRepository matches,
        PlayerCompetitionStatRepository playerStats,
        TournamentAwardRepository awards,
        TournamentRepository tournaments
    ) {
        this.matches = matches;
        this.playerStats = playerStats;
        this.awards = awards;
        this.tournaments = tournaments;
    }

    @Override
    public ResolvedTournamentResult resolve() {
        Optional<Tournament> tournament = tournaments.findCurrent();
        String competitionCode = tournament
            .map(Tournament::competitionCode)
            .filter(Objects::nonNull)
            .orElse(DEFAULT_COMPETITION);

        // Only the current tournament's fixtures: club competitions (PD/CL) have
        // finals and semis of their own that must never leak into the WC truth.
        List<Match> all = matches.all().stream()
            .filter(m -> competitionCode.equals(m.competitionCode()))
            .toList();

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

        // --- Top scorer / assister (derived from competition-scoped stats) ------
        // Only resolvable once the final is played: the goal/assist tallies keep
        // moving until the last match, so an earlier scoring pass would freeze a
        // provisional leader as the final truth.
        boolean tournamentDecided = finalMatch != null
            && finalMatch.status() != null && finalMatch.status().isFinished();

        String topScorerPlayerId = null;
        String topScorerTeamId = null;
        String topAssisterPlayerId = null;
        if (tournamentDecided) {
            // No season filter: a WC competition code only ever spans one season.
            PlayerCompetitionStat topScorer = firstOrNull(playerStats.topScorers(competitionCode, null, 1));
            if (topScorer != null && topScorer.goals() > 0) {
                topScorerPlayerId = topScorer.playerId();
                // The stat row's teamId is the team fed by THIS competition —
                // Player#teamId() may have been clobbered by a club sync.
                topScorerTeamId = topScorer.teamId();
            }

            PlayerCompetitionStat topAssister = firstOrNull(playerStats.topAssisters(competitionCode, null, 1));
            if (topAssister != null && topAssister.assists() > 0) {
                topAssisterPlayerId = topAssister.playerId();
            }
        }

        // --- Jury awards + manual overrides (admin-entered) --------------------
        String mvpPlayerId = null;
        String goldenGlovePlayerId = null;
        String silverBallPlayerId = null;
        String bestYoungPlayerId = null;
        String thirdPlaceTeamId = null;
        Optional<TournamentAward> award = tournament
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

    private static PlayerCompetitionStat firstOrNull(List<PlayerCompetitionStat> list) {
        return list == null || list.isEmpty() ? null : list.get(0);
    }
}
