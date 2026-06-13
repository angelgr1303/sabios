package app.sabios.core.league.domain.event;

import app.sabios.shared.ddd.Command;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when a league owner changes per-league configuration via the settings
 * (gear) menu. Currently carries the {@code coinsEnabled} flag.
 *
 * <p>Consumed by the wallet/power-up contexts so they can react to the coin
 * economy being switched on or off for a league.</p>
 *
 * <p>SAFETY: the aggregate only fires this on an actual state change (no-op when
 * the value is unchanged), so a duplicate request never re-emits the event.</p>
 */
public class LeagueSettingsChanged extends DomainEvent<LeagueSettingsChanged.Cmd> {

    public LeagueSettingsChanged() {
        super();
    }

    public LeagueSettingsChanged(String leagueId, boolean coinsEnabled) {
        super(new Cmd(leagueId, coinsEnabled));
    }

    public String leagueId() {
        return command() != null ? command().leagueId() : null;
    }

    public boolean coinsEnabled() {
        return command() != null && command().coinsEnabled();
    }

    public record Cmd(String leagueId, boolean coinsEnabled) implements Command {}
}
