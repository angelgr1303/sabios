package app.sabios.core.league.infrastructure.config;

import app.sabios.core.league.domain.model.LeagueTier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Centralised access to per-tier caps and pricing.
 *
 * <p>Values are sourced from {@code application.properties} so they can be
 * tuned per environment without rebuilding the artifact. {@code -1} means
 * unlimited. The aggregate is told its cap on construction / upgrade; it
 * never depends on the Spring environment directly.</p>
 */
@Component
public class TierConfig {

    /** Sentinel value for "unlimited" caps. */
    public static final int UNLIMITED = -1;

    private final int freeMaxMembers;
    private final int freeMaxLeaguesPerUser;
    private final int proMaxMembers;
    private final int proMaxLeaguesPerUser;
    private final int proPriceCents;
    private final int platinumMaxMembers;
    private final int platinumMaxLeaguesPerUser;
    private final int platinumPriceCents;

    public TierConfig(
        @Value("${app.tier.free.max-members}") int freeMaxMembers,
        @Value("${app.tier.free.max-leagues-per-user}") int freeMaxLeaguesPerUser,
        @Value("${app.tier.pro.max-members}") int proMaxMembers,
        @Value("${app.tier.pro.max-leagues-per-user}") int proMaxLeaguesPerUser,
        @Value("${app.tier.pro.price-cents}") int proPriceCents,
        @Value("${app.tier.platinum.max-members}") int platinumMaxMembers,
        @Value("${app.tier.platinum.max-leagues-per-user}") int platinumMaxLeaguesPerUser,
        @Value("${app.tier.platinum.price-cents}") int platinumPriceCents
    ) {
        this.freeMaxMembers = freeMaxMembers;
        this.freeMaxLeaguesPerUser = freeMaxLeaguesPerUser;
        this.proMaxMembers = proMaxMembers;
        this.proMaxLeaguesPerUser = proMaxLeaguesPerUser;
        this.proPriceCents = proPriceCents;
        this.platinumMaxMembers = platinumMaxMembers;
        this.platinumMaxLeaguesPerUser = platinumMaxLeaguesPerUser;
        this.platinumPriceCents = platinumPriceCents;
    }

    public int freeMaxMembers()              { return freeMaxMembers; }
    public int freeMaxLeaguesPerUser()       { return freeMaxLeaguesPerUser; }
    public int proMaxMembers()               { return proMaxMembers; }
    public int proMaxLeaguesPerUser()        { return proMaxLeaguesPerUser; }
    public int proPriceCents()               { return proPriceCents; }
    public int platinumMaxMembers()          { return platinumMaxMembers; }
    public int platinumMaxLeaguesPerUser()   { return platinumMaxLeaguesPerUser; }
    public int platinumPriceCents()          { return platinumPriceCents; }

    /** Max members for a given tier. {@link #UNLIMITED} means uncapped. */
    public int maxMembersFor(LeagueTier tier) {
        if (tier.isPlatinum()) return platinumMaxMembers;
        if (tier.isPro())      return proMaxMembers;
        return freeMaxMembers;
    }

    /**
     * Max leagues a user with the given highest tier may CREATE.
     * Considered "highest tier" = if the user owns at least one Platinum
     * league, treat them as Platinum; else if they own at least one PRO
     * league, treat them as PRO; otherwise free.
     */
    public int maxLeaguesPerUserFor(LeagueTier tier) {
        if (tier.isPlatinum()) return platinumMaxLeaguesPerUser;
        if (tier.isPro())      return proMaxLeaguesPerUser;
        return freeMaxLeaguesPerUser;
    }
}
