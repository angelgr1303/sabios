package app.sabios.core.prediction.infrastructure;

import app.sabios.core.prediction.application.scoring.ClubSeasonResult;
import app.sabios.core.prediction.application.scoring.ClubSeasonResultProvider;
import app.sabios.core.prediction.application.scoring.LeagueStandingsCalculator;
import app.sabios.core.prediction.application.scoring.LeagueStandingsCalculator.TeamMatchResult;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStat;
import app.sabios.core.tournament.domain.model.player.PlayerCompetitionStatRepository;
import app.sabios.core.tournament.domain.model.tournament.CompetitionFormat;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Adapter backing the prediction-owned {@link ClubSeasonResultProvider} port
 * with the canonical tournament read-models — the club-competition counterpart
 * of {@link TournamentResultProviderAdapter} (same dependency direction:
 * tournament never imports prediction, prediction may read tournament).
 *
 * <p>Everything is scoped to ONE {@code (competitionCode, seasonId)}: the
 * standings come from that season's finished fixtures, the player props from
 * the competition-scoped {@link PlayerCompetitionStat} rows. Anything not
 * resolvable yet is left {@code null} so its prediction type is skipped rather
 * than scored as a miss.
 */
@Component
public class ClubSeasonResultProviderAdapter implements ClubSeasonResultProvider {

    private final MatchRepository matches;
    private final PlayerCompetitionStatRepository playerStats;

    public ClubSeasonResultProviderAdapter(MatchRepository matches,
                                           PlayerCompetitionStatRepository playerStats) {
        this.matches = matches;
        this.playerStats = playerStats;
    }

    @Override
    public ClubSeasonResult resolve(String competitionCode, Integer seasonId) {
        // Null seasonId spans the whole competition — mirrors LeagueSeasonState's
        // legacy fallback for leagues bound before the feed delivered season ids.
        List<Match> fixtures = matches.all().stream()
            .filter(m -> Objects.equals(competitionCode, m.competitionCode()))
            .filter(m -> seasonId == null || seasonId.equals(m.seasonId()))
            .toList();
        if (fixtures.isEmpty()) {
            return ClubSeasonResult.empty();
        }

        String format = CompetitionFormat.forCompetitionCode(competitionCode).value();
        if (CompetitionFormat.LEAGUE_KO.equals(format)) {
            return resolveLeagueKo(competitionCode, seasonId, fixtures);
        }
        // league (LaLiga) and any other round-robin club format.
        return resolveLeague(competitionCode, seasonId, fixtures);
    }

    // --- league (round-robin, e.g. LaLiga) -------------------------------------

    private ClubSeasonResult resolveLeague(String competitionCode, Integer seasonId, List<Match> fixtures) {
        // The table keeps moving until the last jornada, so NOTHING resolves
        // before the season is over (mirrors the "no pichichi until the final is
        // played" guard for the WC): only when no fixture is playable any more
        // is the standings snapshot the final truth.
        if (anyPlayable(fixtures)) {
            return ClubSeasonResult.empty();
        }

        List<String> table = LeagueStandingsCalculator.table(finishedResults(fixtures));

        // Positional slices — product assumptions, admin-correctable via the
        // resolve-season-prediction endpoint if real qualification shifts (e.g.
        // the Copa winner already qualifying for Europe by league position):
        //   1º       champion            5º-6º  Europa League (2 teams)
        //   2º       runner-up           7º     Conference League (1 team)
        //   3º       third               last 3 relegation (18º-20º in a 20-team league)
        String winner   = positional(table, 0);
        String runnerUp = positional(table, 1);
        String third    = positional(table, 2);
        Set<String> europa     = slice(table, 4, 6);
        Set<String> conference = slice(table, 6, 7);
        Set<String> relegation = table.size() >= 3
            ? slice(table, table.size() - 3, table.size())
            : null;

        // Pichichi / top assister from the competition-scoped stats. Season is
        // over here, so the tallies are final.
        String topScorer   = topPlayer(playerStats.topScorers(competitionCode, seasonId, 1), true);
        String topAssister = topPlayer(playerStats.topAssisters(competitionCode, seasonId, 1), false);

        return new ClubSeasonResult(
            winner, runnerUp, third, europa, conference, relegation, table,
            null, null, null,
            topScorer, topAssister
        );
    }

    // --- league_ko (league phase + knockout, e.g. Champions) --------------------

    private ClubSeasonResult resolveLeagueKo(String competitionCode, Integer seasonId, List<Match> fixtures) {
        // Winner / runner-up / exact score come from the final fixture, mirroring
        // TournamentResultProviderAdapter (a cup crowns its champion in the final,
        // never from a table).
        Match finalMatch = fixtures.stream()
            .filter(m -> m.stage() != null && m.stage().isFinal())
            .findFirst()
            .orElse(null);
        boolean finalPlayed = finalMatch != null
            && finalMatch.status() != null && finalMatch.status().isFinished();

        String winner = null;
        String runnerUp = null;
        Integer finalHomeGoals = null;
        Integer finalAwayGoals = null;
        if (finalPlayed) {
            winner = finalMatch.winnerTeamId();
            finalHomeGoals = finalMatch.homeGoals();
            finalAwayGoals = finalMatch.awayGoals();
            // Runner-up = the finalist that did not win.
            if (winner != null) {
                runnerUp = winner.equals(finalMatch.homeTeamId())
                    ? finalMatch.awayTeamId()
                    : finalMatch.homeTeamId();
            }
        }

        // Semifinalists are known as soon as the semi fixtures have their teams.
        Set<String> semifinalists = new LinkedHashSet<>();
        for (Match m : fixtures) {
            if (m.stage() != null && m.stage().isSemi()) {
                addIfPresent(semifinalists, m.homeTeamId());
                addIfPresent(semifinalists, m.awayTeamId());
            }
        }
        if (semifinalists.isEmpty()) semifinalists = null;

        // league_table for a league_ko competition = the league-phase table
        // (football-data maps LEAGUE_STAGE onto the "group" stage), final once
        // every league-phase fixture is done.
        List<String> table = null;
        List<Match> leaguePhase = fixtures.stream()
            .filter(m -> m.stage() != null && m.stage().isGroup())
            .toList();
        if (!leaguePhase.isEmpty() && !anyPlayable(leaguePhase)) {
            table = LeagueStandingsCalculator.table(finishedResults(leaguePhase));
        }

        // Scorer tallies keep moving until the last match: only resolvable once
        // the final is played (same guard as the WC provider).
        String topScorer = null;
        String topAssister = null;
        if (finalPlayed) {
            topScorer   = topPlayer(playerStats.topScorers(competitionCode, seasonId, 1), true);
            topAssister = topPlayer(playerStats.topAssisters(competitionCode, seasonId, 1), false);
        }

        return new ClubSeasonResult(
            winner, runnerUp, null, null, null, null, table,
            semifinalists, finalHomeGoals, finalAwayGoals,
            topScorer, topAssister
        );
    }

    // --- helpers ---------------------------------------------------------------

    /** True when any fixture can still be played — same vocabulary as LeagueSeasonState. */
    private static boolean anyPlayable(List<Match> fixtures) {
        return fixtures.stream().anyMatch(m -> {
            String status = m.status() == null ? null : m.status().value();
            return "scheduled".equals(status) || "live".equals(status) || "postponed".equals(status);
        });
    }

    /** Finished fixtures with both teams and goals present, as calculator inputs. */
    private static List<TeamMatchResult> finishedResults(List<Match> fixtures) {
        return fixtures.stream()
            .filter(m -> m.status() != null && m.status().isFinished())
            .filter(m -> m.homeTeamId() != null && m.awayTeamId() != null)
            .filter(m -> m.homeGoals() != null && m.awayGoals() != null)
            .map(m -> new TeamMatchResult(m.homeTeamId(), m.awayTeamId(), m.homeGoals(), m.awayGoals()))
            .toList();
    }

    private static String positional(List<String> table, int index) {
        return table.size() > index ? table.get(index) : null;
    }

    /** {@code table[from, to)} as a set, or {@code null} when the table is too short. */
    private static Set<String> slice(List<String> table, int from, int to) {
        if (table.size() < to) {
            return null;
        }
        return new LinkedHashSet<>(table.subList(from, to));
    }

    /** The leader's player id, or {@code null} when nobody tallied yet. */
    private static String topPlayer(List<PlayerCompetitionStat> ranked, boolean byGoals) {
        if (ranked == null || ranked.isEmpty()) {
            return null;
        }
        PlayerCompetitionStat top = ranked.get(0);
        int tally = byGoals ? top.goals() : top.assists();
        return tally > 0 ? top.playerId() : null;
    }

    private static void addIfPresent(Set<String> set, String id) {
        if (id != null && !id.isBlank()) set.add(id);
    }
}
