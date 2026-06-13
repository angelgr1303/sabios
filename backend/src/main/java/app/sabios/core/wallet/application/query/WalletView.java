package app.sabios.core.wallet.application.query;

/**
 * Read model: a user's global SabiCoins balance.
 *
 * <p>Mirrors the frontend {@code Wallet} interface ({@code { balance }}); the
 * {@code userId} is included for callers that need to attribute the balance.</p>
 */
public record WalletView(String userId, int balance) {
}
