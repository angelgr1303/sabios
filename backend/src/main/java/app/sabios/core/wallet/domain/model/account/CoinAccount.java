package app.sabios.core.wallet.domain.model.account;

import app.sabios.core.wallet.domain.exception.InsufficientCoinsException;
import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * Per-user coin balance account. The aggregate {@code id} IS the userId
 * (one account per user). Optimistic locking ({@code @Version}, inherited from
 * {@link AggregateRoot}) guards concurrent credit/debit races; the
 * append-only {@code coin_ledger_entry} table remains the audit source of truth.
 *
 * <p>All balance arithmetic lives here, not in handlers — see {@link #credit}
 * and {@link #debit}.</p>
 */
@Entity
@Table(name = "coin_account")
@Access(AccessType.FIELD)
public class CoinAccount extends AggregateRoot {

    @Column(name = "balance", nullable = false)
    private int balance;

    protected CoinAccount() {
        // Hibernate requires a no-arg ctor.
    }

    /** Opens a fresh account for the user with a zero balance. */
    public CoinAccount(String userId) {
        super(userId);
        this.balance = 0;
    }

    public int balance() {
        return balance;
    }

    /** Adds coins to the balance. {@code amount} must be positive. */
    public void credit(int amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Credit amount must be positive: " + amount);
        }
        this.balance += amount;
        touch();
    }

    /**
     * Removes coins from the balance.
     *
     * @throws InsufficientCoinsException if {@code balance < amount}.
     */
    public void debit(int amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Debit amount must be positive: " + amount);
        }
        if (balance < amount) {
            throw new InsufficientCoinsException(balance, amount);
        }
        this.balance -= amount;
        touch();
    }
}
