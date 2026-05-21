package app.sabios.core.tournament.application.query;

import app.sabios.core.tournament.domain.model.match.Match;

import java.time.LocalDateTime;

/**
 * Read model for {@code Match}.
 */
public class MatchView {

    public String id;
    public Integer externalId;
    public String matchday;
    public String stage;
    public String homeTeamId;
    public String awayTeamId;
    public Integer homeGoals;
    public Integer awayGoals;
    public LocalDateTime kickoffAt;
    public String status;
    public String winnerTeamId;

    public MatchView() {
        // For frameworks needing a no-arg ctor.
    }

    public MatchView(String id,
                     Integer externalId,
                     String matchday,
                     String stage,
                     String homeTeamId,
                     String awayTeamId,
                     Integer homeGoals,
                     Integer awayGoals,
                     LocalDateTime kickoffAt,
                     String status,
                     String winnerTeamId) {
        this.id = id;
        this.externalId = externalId;
        this.matchday = matchday;
        this.stage = stage;
        this.homeTeamId = homeTeamId;
        this.awayTeamId = awayTeamId;
        this.homeGoals = homeGoals;
        this.awayGoals = awayGoals;
        this.kickoffAt = kickoffAt;
        this.status = status;
        this.winnerTeamId = winnerTeamId;
    }

    public MatchView(Match match) {
        this(
            match.id(),
            match.externalId(),
            match.matchday(),
            match.stage().value(),
            match.homeTeamId(),
            match.awayTeamId(),
            match.homeGoals(),
            match.awayGoals(),
            match.kickoffAt(),
            match.status().value(),
            match.winnerTeamId()
        );
    }
}
