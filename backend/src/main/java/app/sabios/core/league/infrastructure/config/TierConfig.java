package app.sabios.core.league.infrastructure.config;

import app.sabios.core.league.domain.model.LeagueTier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Centralised access to the per-tier {@code maxMembers} caps.
 *
 * <p>Values are sourced from {@code application.properties} so they can be
 * tuned per environment without rebuilding the artifact. The aggregate is
 * told its cap on construction / upgrade; it never depends on the Spring
 * environment directly.</p>
 */
@Component
public class TierConfig {

    private final int freeMaxMembers;
    private final int proMaxMembers;

    public TierConfig(
        @Value("${app.tier.free.max-members}") int freeMaxMembers,
        @Value("${app.tier.pro.max-members}") int proMaxMembers
    ) {
        this.freeMaxMembers = freeMaxMembers;
        this.proMaxMembers = proMaxMembers;
    }

    public int freeMaxMembers() {
        return freeMaxMembers;
    }

    public int proMaxMembers() {
        return proMaxMembers;
    }

    public int maxMembersFor(LeagueTier tier) {
        return tier.isPro() ? proMaxMembers : freeMaxMembers;
    }
}
