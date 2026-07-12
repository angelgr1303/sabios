package app.sabios.payment.application.command;

import app.sabios.payment.domain.command.CreateCheckoutSession;
import app.sabios.payment.domain.model.CheckoutSession;
import app.sabios.payment.domain.model.CheckoutSessionRepository;
import app.sabios.payment.infrastructure.StripeClient;
import app.sabios.payment.infrastructure.StripeSessionResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;

/**
 * Verifies the create-checkout handler:
 * <ul>
 *   <li>Calls the Stripe client.</li>
 *   <li>Persists a pending {@link CheckoutSession} aggregate carrying the Stripe id.</li>
 *   <li>Returns the hosted checkout URL.</li>
 * </ul>
 *
 * <p>{@link StripeClient} is subclassed inline (rather than mocked) so its
 * {@code @PostConstruct} init logic is irrelevant — the subclass overrides
 * {@code createCheckoutSession} to return a canned response, exercising the
 * handler without touching Stripe.
 */
@ExtendWith(MockitoExtension.class)
class CreateCheckoutSessionHandlerTest {

    @Mock
    private CheckoutSessionRepository repository;

    @Test
    void creates_pending_session_and_returns_checkout_url() {
        StripeClient stripeClient = stubClient("cs_test_123", "https://stripe.test/checkout/cs_test_123");
        var handler = new CreateCheckoutSessionHandler(stripeClient, repository,
            org.mockito.Mockito.mock(app.sabios.core.league.application.LeagueSeasonState.class));

        var command = new CreateCheckoutSession(
            "550e8400-e29b-41d4-a716-446655440000",
            "league-1",
            "user-1",
            "pro"
        );

        Object result = handler.handle(command);

        assertThat(result).isEqualTo("https://stripe.test/checkout/cs_test_123");

        ArgumentCaptor<CheckoutSession> captor = ArgumentCaptor.forClass(CheckoutSession.class);
        verify(repository).save(captor.capture());
        CheckoutSession saved = captor.getValue();
        assertThat(saved.id()).isEqualTo(command.id());
        assertThat(saved.leagueId()).isEqualTo("league-1");
        assertThat(saved.userId()).isEqualTo("user-1");
        assertThat(saved.stripeSessionId()).isEqualTo("cs_test_123");
        assertThat(saved.status().isPending()).isTrue();
        assertThat(saved.completedAt()).isNull();
    }

    private static StripeClient stubClient(String stripeId, String url) {
        return new StripeClient("", "", "", "", "", "", "", "", "") {
            @Override
            public StripeSessionResponse createCheckoutSession(String leagueId, String userId, String tier) {
                return new StripeSessionResponse(stripeId, url);
            }
        };
    }
}
