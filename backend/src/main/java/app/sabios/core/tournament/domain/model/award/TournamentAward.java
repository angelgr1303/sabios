package app.sabios.core.tournament.domain.model.award;

import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * Singleton-style aggregate holding the end-of-tournament awards that the
 * admin inputs manually (Balón de Oro, Silver Ball, Best Young Player,
 * Golden Glove, Third Place team).
 *
 * <p>It also carries optional <em>manual overrides</em> for the three
 * outcomes that are normally derived automatically from the synced player
 * stats — top scorer (Golden Boot), top assister and the top scorer's team.
 * When set, the override wins over the derived value; when left blank the
 * scoring falls back to the feed. This is a safety net for when the free
 * football-data feed is incomplete (e.g. it omits assists).
 *
 * <p>One row per tournament. The {@code id} is the tournament id itself so
 * there is at most one row.
 */
@Entity
@Table(name = "tournament_award")
@Access(AccessType.FIELD)
public class TournamentAward extends AggregateRoot {

    @Column(name = "mvp_player_id", length = 36)
    private String mvpPlayerId;

    @Column(name = "silver_ball_player_id", length = 36)
    private String silverBallPlayerId;

    @Column(name = "best_young_player_id", length = 36)
    private String bestYoungPlayerId;

    @Column(name = "golden_glove_player_id", length = 36)
    private String goldenGlovePlayerId;

    @Column(name = "third_place_team_id", length = 36)
    private String thirdPlaceTeamId;

    // Optional manual overrides for the otherwise auto-derived outcomes.
    @Column(name = "top_scorer_player_id", length = 36)
    private String topScorerPlayerId;

    @Column(name = "top_assister_player_id", length = 36)
    private String topAssisterPlayerId;

    @Column(name = "top_scorer_team_id", length = 36)
    private String topScorerTeamId;

    protected TournamentAward() {
        // Hibernate requires a no-arg ctor.
    }

    public TournamentAward(String tournamentId) {
        super(tournamentId);
    }

    public void update(String mvpPlayerId,
                       String silverBallPlayerId,
                       String bestYoungPlayerId,
                       String goldenGlovePlayerId,
                       String thirdPlaceTeamId,
                       String topScorerPlayerId,
                       String topAssisterPlayerId,
                       String topScorerTeamId) {
        if (mvpPlayerId != null && !mvpPlayerId.isBlank()) {
            this.mvpPlayerId = mvpPlayerId;
        }
        if (silverBallPlayerId != null && !silverBallPlayerId.isBlank()) {
            this.silverBallPlayerId = silverBallPlayerId;
        }
        if (bestYoungPlayerId != null && !bestYoungPlayerId.isBlank()) {
            this.bestYoungPlayerId = bestYoungPlayerId;
        }
        if (goldenGlovePlayerId != null && !goldenGlovePlayerId.isBlank()) {
            this.goldenGlovePlayerId = goldenGlovePlayerId;
        }
        if (thirdPlaceTeamId != null && !thirdPlaceTeamId.isBlank()) {
            this.thirdPlaceTeamId = thirdPlaceTeamId;
        }
        if (topScorerPlayerId != null && !topScorerPlayerId.isBlank()) {
            this.topScorerPlayerId = topScorerPlayerId;
        }
        if (topAssisterPlayerId != null && !topAssisterPlayerId.isBlank()) {
            this.topAssisterPlayerId = topAssisterPlayerId;
        }
        if (topScorerTeamId != null && !topScorerTeamId.isBlank()) {
            this.topScorerTeamId = topScorerTeamId;
        }
        touch();
    }

    // --- Accessors -------------------------------------------------------------

    public String mvpPlayerId()          { return mvpPlayerId; }
    public String silverBallPlayerId()   { return silverBallPlayerId; }
    public String bestYoungPlayerId()    { return bestYoungPlayerId; }
    public String goldenGlovePlayerId()  { return goldenGlovePlayerId; }
    public String thirdPlaceTeamId()     { return thirdPlaceTeamId; }
    public String topScorerPlayerId()    { return topScorerPlayerId; }
    public String topAssisterPlayerId()  { return topAssisterPlayerId; }
    public String topScorerTeamId()      { return topScorerTeamId; }
}
