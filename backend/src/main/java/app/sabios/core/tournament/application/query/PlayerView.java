package app.sabios.core.tournament.application.query;

import app.sabios.core.tournament.domain.model.player.Player;

/**
 * Read model for {@code Player}.
 */
public class PlayerView {

    public String id;
    public Integer externalId;
    public String name;
    public String position;
    public String teamId;
    public int tournamentGoals;
    public int tournamentAssists;

    public PlayerView() {
        // For frameworks needing a no-arg ctor.
    }

    public PlayerView(String id,
                      Integer externalId,
                      String name,
                      String position,
                      String teamId,
                      int tournamentGoals,
                      int tournamentAssists) {
        this.id = id;
        this.externalId = externalId;
        this.name = name;
        this.position = position;
        this.teamId = teamId;
        this.tournamentGoals = tournamentGoals;
        this.tournamentAssists = tournamentAssists;
    }

    public PlayerView(Player player) {
        this(player.id(), player.externalId(), player.name(), player.position(),
            player.teamId(), player.tournamentGoals(), player.tournamentAssists());
    }
}
