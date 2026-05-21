package app.sabios.core.league.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to customise a league's cosmetic fields (crest, banner colour, motto).
 *
 * <p>Owner-only and PRO-tier-only — free leagues cannot be customised.</p>
 */
public record CustomizeLeague(
    String id,
    String requesterUserId,
    String crestEmoji,
    String bannerColor,
    String motto
) implements Command {

    public String leagueId() {
        return id;
    }
}
