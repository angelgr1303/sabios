package app.sabios.core.league.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when an admin manually flips a league's tier (no payment involved).
 *
 * <p>Separate from {@link LeagueUpgradedToPro} so cross-context listeners can
 * distinguish "paid upgrade" from "admin grant" — the entitlement table, for
 * example, should not record a Stripe charge for an admin grant.</p>
 */
public class LeagueTierChangedByAdmin extends DomainEvent<LeagueTierChangedByAdmin.Cmd> {

    public LeagueTierChangedByAdmin() {
        super();
    }

    public LeagueTierChangedByAdmin(String leagueId, String previousTier, String newTier) {
        super(new Cmd(leagueId, previousTier, newTier));
    }

    public String leagueId() {
        return command() != null ? command().leagueId() : null;
    }

    public String previousTier() {
        return command() != null ? command().previousTier() : null;
    }

    public String newTier() {
        return command() != null ? command().newTier() : null;
    }

    public record Cmd(String leagueId, String previousTier, String newTier) implements Command {}
}
