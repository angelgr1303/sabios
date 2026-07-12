package app.sabios.core.tournament.application.query;

import app.sabios.core.tournament.domain.model.match.Match;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Read model for {@code Match}.
 *
 * {@code kickoffAt} is serialized as a UTC {@link Instant} (ISO-8601 with a
 * trailing {@code Z}) so JS {@code new Date(...)} can parse it into the
 * correct moment regardless of the client's timezone. The domain still
 * holds it as a {@link LocalDateTime} (we know it's UTC because MySQL is
 * configured with {@code serverTimezone=UTC}), and we convert at the API
 * boundary.
 */
public class MatchView {

    public String id;
    public Integer externalId;
    public String competitionCode;
    public String matchday;
    public String stage;
    public String homeTeamId;
    public String awayTeamId;
    public Integer homeGoals;
    public Integer awayGoals;
    public Instant kickoffAt;
    public String status;
    public String winnerTeamId;
    public Integer totalCards;
    public String motmPlayerId;
    public List<String> scorerPlayerIds;
    public List<String> assisterPlayerIds;
    /** football-data season id — scopes jornada keys client-side. */
    public Integer seasonId;

    public MatchView() {
        // For frameworks needing a no-arg ctor.
    }

    public MatchView(String id,
                     Integer externalId,
                     String competitionCode,
                     String matchday,
                     String stage,
                     String homeTeamId,
                     String awayTeamId,
                     Integer homeGoals,
                     Integer awayGoals,
                     LocalDateTime kickoffAt,
                     String status,
                     String winnerTeamId,
                     Integer seasonId) {
        this.id = id;
        this.externalId = externalId;
        this.competitionCode = competitionCode;
        this.matchday = matchday;
        this.stage = stage;
        this.homeTeamId = homeTeamId;
        this.awayTeamId = awayTeamId;
        this.homeGoals = homeGoals;
        this.awayGoals = awayGoals;
        this.kickoffAt = kickoffAt != null ? kickoffAt.toInstant(ZoneOffset.UTC) : null;
        this.status = status;
        this.winnerTeamId = winnerTeamId;
        this.seasonId = seasonId;
    }

    public MatchView(Match match) {
        this(
            match.id(),
            match.externalId(),
            match.competitionCode(),
            match.matchday(),
            match.stage().value(),
            match.homeTeamId(),
            match.awayTeamId(),
            match.homeGoals(),
            match.awayGoals(),
            match.kickoffAt(),
            match.status().value(),
            match.winnerTeamId(),
            match.seasonId()
        );
        this.totalCards = match.totalCards();
        this.motmPlayerId = match.motmPlayerId();
        this.scorerPlayerIds = match.scorerPlayerIdList();
        this.assisterPlayerIds = match.assisterPlayerIdList();
    }
}
