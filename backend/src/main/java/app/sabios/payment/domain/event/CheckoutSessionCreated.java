package app.sabios.payment.domain.event;

import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.shared.ddd.DomainEvent;

/**
 * Emitted when a Stripe Checkout session has been created and persisted.
 *
 * <p>Carries the Stripe session id and the URL the client should redirect to.
 */
public class CheckoutSessionCreated extends DomainEvent<CreateCheckoutSession> {

    private final String leagueId;
    private final String userId;
    private final String stripeSessionId;
    private final String checkoutUrl;

    public CheckoutSessionCreated() {
        super();
        this.leagueId = null;
        this.userId = null;
        this.stripeSessionId = null;
        this.checkoutUrl = null;
    }

    public CheckoutSessionCreated(CreateCheckoutSession command, String stripeSessionId, String checkoutUrl) {
        super(command);
        this.leagueId = command.leagueId();
        this.userId = command.userId();
        this.stripeSessionId = stripeSessionId;
        this.checkoutUrl = checkoutUrl;
    }

    public String leagueId() {
        return leagueId;
    }

    public String userId() {
        return userId;
    }

    public String stripeSessionId() {
        return stripeSessionId;
    }

    public String checkoutUrl() {
        return checkoutUrl;
    }
}
