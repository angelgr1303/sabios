package app.sabios.core.tournament.domain.model.team;

import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/**
 * Aggregate for a competing national team.
 *
 * <p>Sourced from football-data.org. Identity comes from a UUID v4 to keep the
 * aggregate locally stable; the upstream provider's numeric id is captured in
 * {@code externalId} so syncs can find the matching row.
 */
@Entity
@Table(
    name = "team",
    indexes = {
        // ix_team_tournament_group — group-standings tab queries
        // `WHERE tournament_id = ? AND group_key = ?` ordered by group letter.
        @Index(name = "ix_team_tournament_group", columnList = "tournament_id,group_key")
    }
)
@Access(AccessType.FIELD)
public class Team extends AggregateRoot {

    @Column(name = "external_id", nullable = false, unique = true)
    private Integer externalId;

    @Column(name = "code", length = 3, nullable = false)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "crest_url", length = 500)
    private String crestUrl;

    @Column(name = "group_key", length = 1)
    private String groupKey;

    @Column(name = "tournament_id", length = 36, nullable = false)
    private String tournamentId;

    protected Team() {
        // Hibernate requires a no-arg ctor.
    }

    public Team(String id,
                Integer externalId,
                String code,
                String name,
                String crestUrl,
                String groupKey,
                String tournamentId) {
        super(id);
        this.externalId = externalId;
        this.code = code;
        this.name = name;
        this.crestUrl = crestUrl;
        this.groupKey = groupKey;
        this.tournamentId = tournamentId;
    }

    public void updateProfile(String code, String name, String crestUrl, String groupKey) {
        boolean changed = false;
        if (code != null && !code.equals(this.code)) {
            this.code = code;
            changed = true;
        }
        if (name != null && !name.equals(this.name)) {
            this.name = name;
            changed = true;
        }
        if (crestUrl != null && !crestUrl.equals(this.crestUrl)) {
            this.crestUrl = crestUrl;
            changed = true;
        }
        if (groupKey != null && !groupKey.equals(this.groupKey)) {
            this.groupKey = groupKey;
            changed = true;
        }
        if (changed) {
            touch();
        }
    }

    // --- Accessors -------------------------------------------------------------

    public Integer externalId() { return externalId; }
    public String code()        { return code; }
    public String name()        { return name; }
    public String crestUrl()    { return crestUrl; }
    public String groupKey()    { return groupKey; }
    public String tournamentId(){ return tournamentId; }
}
