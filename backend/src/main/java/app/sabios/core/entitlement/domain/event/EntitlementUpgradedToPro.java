package app.sabios.core.entitlement.domain.event;

import app.sabios.core.entitlement.domain.command.MarkEntitlementPro;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when a league's entitlement is upgraded from {@code free} to {@code pro}.
 *
 * <p>The {@code payment/} bounded context (built by a different agent) is
 * expected to publish the canonical version of this event at the same fully
 * qualified name. We declare an in-context copy here to break the compile-time
 * dependency between the entitlement and payment contexts during parallel
 * development. The merge leader will dedupe if both copies survive.</p>
 */
public class EntitlementUpgradedToPro extends DomainEvent<MarkEntitlementPro> {

    public EntitlementUpgradedToPro() {
        super();
    }

    public EntitlementUpgradedToPro(MarkEntitlementPro command) {
        super(command);
    }

    public String leagueId() {
        return command() != null ? command().leagueId() : null;
    }

    /** The purchased tier ({@code pro} | {@code platinum}), propagated to the league upgrade. */
    public String tier() {
        return command() != null ? command().tier() : null;
    }
}
