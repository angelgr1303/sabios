package app.sabios.payment.domain.event;

import app.sabios.payment.domain.command.MarkCheckoutCompleted;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted by the {@code CheckoutSession} aggregate when Stripe confirms payment.
 *
 * <p>Listened for by {@code core/entitlement/} (built by a sibling agent — do not
 * import). The entitlement context promotes the league's tier to {@code pro}.
 */
public class EntitlementUpgradedToPro extends DomainEvent<MarkCheckoutCompleted> {

    private final String leagueId;
    private final String stripeSessionId;
    private final String userId;
    private final String tier;

    public EntitlementUpgradedToPro() {
        super();
        this.leagueId = null;
        this.stripeSessionId = null;
        this.userId = null;
        this.tier = null;
    }

    public EntitlementUpgradedToPro(MarkCheckoutCompleted command) {
        super(command);
        this.leagueId = command.leagueId();
        this.stripeSessionId = command.stripeSessionId();
        this.userId = command.userId();
        this.tier = command.tier();
    }

    public String leagueId() {
        return leagueId;
    }

    public String stripeSessionId() {
        return stripeSessionId;
    }

    public String userId() {
        return userId;
    }

    public String tier() {
        return tier;
    }
}
