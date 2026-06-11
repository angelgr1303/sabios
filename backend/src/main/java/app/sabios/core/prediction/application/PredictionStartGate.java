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
