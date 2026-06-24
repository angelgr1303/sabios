package app.sabios.core.powerup.infrastructure;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.powerup.application.LeaguePurchaseConfig;
import org.springframework.stereotype.Component;

/**
 * Reads the per-league {@code allowedPurchases} configuration from the
 * {@code league} bounded context and delegates to {@link League#isPurchaseAllowed}.
 * Mirrors {@code LeagueCoinsStateAdapter} / {@code LeagueCompetitionAdapter} — a
 * data-level (id reference) cross-context read, never a JPA association.
 *
 * <p><b>SAFETY — fail to ALLOWED:</b> a missing league yields {@code true} so the
 * power-up flow degrades to the legacy "everything allowed" behaviour; the only
 * path to {@code false} is an existing league whose owner opted that type out.</p>
 */
@Component
public class LeaguePurchaseConfigAdapter implements LeaguePurchaseConfig {

    private final LeagueRepository leagues;

    public LeaguePurchaseConfigAdapter(LeagueRepository leagues) {
        this.leagues = leagues;
    }

    @Override
    public boolean isAllowed(String leagueId, String powerUpType) {
        return leagues.findBy(leagueId)
            .map(l -> l.isPurchaseAllowed(powerUpType))
            .orElse(true);
    }
}
