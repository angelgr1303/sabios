package app.sabios.core.wallet.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when a debit would take a {@code CoinAccount} below zero.
 */
public class InsufficientCoinsException extends DomainException {

    public InsufficientCoinsException(int balance, int requested) {
        super("INSUFFICIENT_COINS",
            "No tienes suficientes SabiCoins para esta acción.");
    }
}
