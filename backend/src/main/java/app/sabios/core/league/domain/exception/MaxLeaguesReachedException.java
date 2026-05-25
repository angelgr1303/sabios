package app.sabios.core.league.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Thrown when a user tries to create more leagues than their highest tier allows.
 *
 * <p>The cap is enforced at the application layer (the {@code CreateLeagueHandler}),
 * not in the aggregate, because it depends on a cross-aggregate count.</p>
 */
public class MaxLeaguesReachedException extends DomainException {

    public MaxLeaguesReachedException(String ownerUserId, int cap) {
        super("MAX_LEAGUES_REACHED",
            "Has alcanzado el límite de " + cap
                + " ligas. Mejora a PRO o PLATINUM para crear más.");
    }
}
