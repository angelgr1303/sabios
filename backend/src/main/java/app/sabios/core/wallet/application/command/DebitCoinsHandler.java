package app.sabios.core.wallet.application.command;

import app.sabios.core.wallet.domain.command.DebitCoins;
import app.sabios.core.wallet.domain.exception.InsufficientCoinsException;
import app.sabios.core.wallet.domain.model.account.CoinAccount;
import app.sabios.core.wallet.domain.model.account.CoinAccountRepository;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntry;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntryRepository;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Debits coins from a user. Loads the {@link CoinAccount}, applies
 * {@code account.debit(amount)} (which throws {@link InsufficientCoinsException}
 * if the balance is too low), and appends a negative-delta ledger entry.
 *
 * <p><b>Idempotent:</b> if a ledger entry already exists for
 * {@code (userId, refType, refId)} the command is a no-op.</p>
 */
@Component
public class DebitCoinsHandler implements CommandHandler<DebitCoins> {

    private final CoinAccountRepository accounts;
    private final CoinLedgerEntryRepository ledger;

    public DebitCoinsHandler(CoinAccountRepository accounts, CoinLedgerEntryRepository ledger) {
        this.accounts = accounts;
        this.ledger = ledger;
    }

    @Override
    public Object handle(DebitCoins command) {
        if (command.amount() <= 0) {
            throw new IllegalArgumentException("Debit amount must be positive: " + command.amount());
        }

        if (ledger.existsByRef(command.userId(), command.refType(), command.refId())) {
            int balance = accounts.findBy(command.userId()).map(CoinAccount::balance).orElse(0);
            return Map.of("balance", balance, "applied", false);
        }

        CoinAccount account = accounts.findBy(command.userId())
            .orElseThrow(() -> new InsufficientCoinsException(0, command.amount()));
        account.debit(command.amount());
        accounts.save(account);

        CoinLedgerEntry entry = new CoinLedgerEntry(
            command.userId(),
            CoinReason.of(command.reason()),
            -command.amount(),
            command.refType(),
            command.refId(),
            account.balance()
        );
        ledger.save(entry);

        return Map.of("balance", account.balance(), "applied", true);
    }
}
