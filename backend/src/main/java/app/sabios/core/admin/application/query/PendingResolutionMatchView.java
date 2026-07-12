package app.sabios.core.admin.application.query;

import app.sabios.core.tournament.domain.model.match.Match;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Read model for matches pending admin resolution. Includes team names
 * so the frontend does not need a separate lookup.
 */
public class PendingResolutionMatchView {

    public String id;
    public String matchday;
    public String stage;
    public String competitionCode;
    public String homeTeamId;
    public String awayTeamId;
    public String homeTeamName;
    public String awayTeamName;
    public Integer homeGoals;
    public Integer awayGoals;
    public Instant kickoffAt;
    public Integer totalCards;
    public String motmPlayerId;
    public List<String> scorerPlayerIds;
    public List<String> assisterPlayerIds;
    /** Who advanced (knockout); lets the admin form pre-fill the tie-break pickers. */
    public String winnerTeamId;
    /** How a knockout tie was settled: {@code extra_time} / {@code penalty_shootout}. */
    public String resultDuration;

    public PendingResolutionMatchView() {
        // For frameworks needing a no-arg ctor.
    }

    public PendingResolutionMatchView(Match match, String homeTeamName, String awayTeamName) {
        this.id = match.id();
        this.matchday = match.matchday();
        this.stage = match.stage().value();
        this.competitionCode = match.competitionCode();
        this.homeTeamId = match.homeTeamId();
        this.awayTeamId = match.awayTeamId();
        this.homeTeamName = homeTeamName;
        this.awayTeamName = awayTeamName;
        this.homeGoals = match.homeGoals();
        this.awayGoals = match.awayGoals();
        this.kickoffAt = match.kickoffAt() != null
            ? match.kickoffAt().toInstant(ZoneOffset.UTC)
            : null;
        this.totalCards = match.totalCards();
        this.motmPlayerId = match.motmPlayerId();
        this.scorerPlayerIds = match.scorerPlayerIdList();
        this.assisterPlayerIds = match.assisterPlayerIdList();
        this.winnerTeamId = match.winnerTeamId();
        this.resultDuration = match.resultDuration();
    }
}
