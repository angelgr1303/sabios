package app.sabios.core.prediction.application;

import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Shared "has it started yet?" predicates that decide when predictions become
 * due to lock / reveal. Extracted because the same {@code tournamentStarted()}
 * / {@code groupStarted(group)} logic is needed in the write-guard
 * ({@code PlacePredictionHandler}), the reveal ({@code UserPredictionsController})
 * and the relock path ({@code RelockLeaguePredictionsHandler}) — keeping one
 * copy avoids the three drifting apart.
 *
 * <p>These are tournament-wide / group-wide facts: they do NOT consider a
 * league's reopen flags. Callers combine them with {@link LeagueReopenState} to
 * get the league-aware lock decision.</p>
 */
@Component
public class PredictionStartGate {

    private final MatchRepository matches;
    private final TeamRepository teams;

    public PredictionStartGate(MatchRepository matches, TeamRepository teams) {
        this.matches = matches;
        this.teams = teams;
    }

    /**
     * True once any fixture has kicked off — i.e. it is live, finished, or a
     * still-scheduled match whose kickoff time has already passed (the brief
     * window before the ingestion scheduler flips it to {@code live}).
     * Postponed / cancelled fixtures don't count.
     */
    public boolean tournamentStarted() {
        LocalDateTime now = LocalDateTime.now();
        return matches.all().stream().anyMatch(m -> kickedOff(m, now));
    }

    /**
     * Competition-scoped variant of {@link #tournamentStarted()}: true once any
     * fixture <em>of the given competition</em> has kicked off. Needed once
     * multiple competitions share the match table — a WC league's globals must
     * not lock just because a LaLiga fixture started. With only WC ingested this
     * is identical to {@link #tournamentStarted()}.
     */
    public boolean competitionStarted(String competitionCode) {
        LocalDateTime now = LocalDateTime.now();
        return matches.all().stream()
            .filter(m -> competitionCode == null || competitionCode.equals(m.competitionCode()))
            .anyMatch(m -> kickedOff(m, now));
    }

    /**
     * Fantasy-style lock predicate for club competitions (PD/CL): true once the
     * FIRST fixture of {@code (competitionCode, matchday)} has kicked off, so the
     * whole jornada locks together regardless of each match's individual kickoff.
     * Never used by the World Cup path.
     */
    public boolean matchdayStarted(String competitionCode, String matchday) {
        return matchdayStarted(competitionCode, matchday, null);
    }

    /**
     * Season-scoped variant: jornada keys (MD1..) repeat every season within a
     * competition, so when the target match carries a season id only fixtures
     * of that SAME season count — otherwise last season's finished MD1 would
     * read this season's MD1 as already started. {@code seasonId == null}
     * (legacy rows) keeps the unscoped behaviour.
     */
    public boolean matchdayStarted(String competitionCode, String matchday, Integer seasonId) {
        if (matchday == null || matchday.isBlank()) {
            return false;
        }
        LocalDateTime now = LocalDateTime.now();
        return matches.all().stream()
            .filter(m -> competitionCode == null || competitionCode.equals(m.competitionCode()))
            .filter(m -> matchday.equals(m.matchday()))
            .filter(m -> seasonId == null || seasonId.equals(m.seasonId()))
            .anyMatch(m -> kickedOff(m, now));
    }

    /**
     * True once the given group's first group-stage fixture has kicked off. A
     * match belongs to a group when either team carries that {@code groupKey}.
     */
    public boolean groupStarted(String group) {
        if (group == null || group.isBlank()) {
            return false;
        }
        Set<String> teamIds = teams.findByGroup(group).stream()
            .map(Team::id)
            .collect(Collectors.toSet());
        if (teamIds.isEmpty()) {
            return false;
        }
        LocalDateTime now = LocalDateTime.now();
        return matches.all().stream().anyMatch(m ->
            m.stage() != null && m.stage().isGroup()
                && (teamIds.contains(m.homeTeamId()) || teamIds.contains(m.awayTeamId()))
                && kickedOff(m, now)
        );
    }

    /** A fixture has kicked off if it is live/finished, or scheduled past its kickoff. */
    private boolean kickedOff(Match m, LocalDateTime now) {
        return m.status().isLive()
            || m.status().isFinished()
            || (m.status().isScheduled() && m.kickoffAt() != null && !m.kickoffAt().isAfter(now));
    }
}
