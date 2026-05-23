package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin operation: save end-of-tournament awards (MVP, Silver Ball, Best
 * Young Player, Golden Glove, Third Place). All fields are optional so the
 * admin can fill them incrementally.
 */
public record SaveTournamentAwards(
    String mvpPlayerId,
    String silverBallPlayerId,
    String bestYoungPlayerId,
    String goldenGlovePlayerId,
    String thirdPlaceTeamId
) implements Command {}
