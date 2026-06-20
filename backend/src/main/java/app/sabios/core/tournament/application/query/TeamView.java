package app.sabios.core.tournament.application.query;

import app.sabios.core.tournament.domain.model.team.Team;

/**
 * Read model for {@code Team}.
 */
public class TeamView {

    public String id;
    public Integer externalId;
    public String code;
    public String name;
    public String crestUrl;
    public String groupKey;
    public String tournamentId;
    /** Competition this team belongs to (WC | PD | CL) — for client-side scoping. */
    public String competitionCode;

    public TeamView() {
        // For frameworks needing a no-arg ctor.
    }

    public TeamView(String id,
                    Integer externalId,
                    String code,
                    String name,
                    String crestUrl,
                    String groupKey,
                    String tournamentId) {
        this.id = id;
        this.externalId = externalId;
        this.code = code;
        this.name = name;
        this.crestUrl = crestUrl;
        this.groupKey = groupKey;
        this.tournamentId = tournamentId;
    }

    /** Full ctor incl. the team's competition code (joined from its tournament). */
    public TeamView(String id,
                    Integer externalId,
                    String code,
                    String name,
                    String crestUrl,
                    String groupKey,
                    String tournamentId,
                    String competitionCode) {
        this(id, externalId, code, name, crestUrl, groupKey, tournamentId);
        this.competitionCode = competitionCode;
    }

    public TeamView(Team team) {
        this(team.id(), team.externalId(), team.code(), team.name(),
            team.crestUrl(), team.groupKey(), team.tournamentId());
    }
}
