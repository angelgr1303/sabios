package app.sabios.core.admin.application.query;

import app.sabios.core.tournament.domain.model.award.TournamentAward;

/**
 * Read model for the current tournament awards. Returned by the admin GET
 * endpoint so the form can be pre-filled.
 */
public class TournamentAwardView {

    public String tournamentId;
    public String mvpPlayerId;
    public String silverBallPlayerId;
    public String bestYoungPlayerId;
    public String goldenGlovePlayerId;
    public String thirdPlaceTeamId;
    public String topScorerPlayerId;
    public String topAssisterPlayerId;
    public String topScorerTeamId;

    public TournamentAwardView() {
        // For frameworks needing a no-arg ctor.
    }

    public TournamentAwardView(TournamentAward award) {
        this.tournamentId = award.id();
        this.mvpPlayerId = award.mvpPlayerId();
        this.silverBallPlayerId = award.silverBallPlayerId();
        this.bestYoungPlayerId = award.bestYoungPlayerId();
        this.goldenGlovePlayerId = award.goldenGlovePlayerId();
        this.thirdPlaceTeamId = award.thirdPlaceTeamId();
        this.topScorerPlayerId = award.topScorerPlayerId();
        this.topAssisterPlayerId = award.topAssisterPlayerId();
        this.topScorerTeamId = award.topScorerTeamId();
    }
}
