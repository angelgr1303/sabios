package app.sabios.core.wallet.application.command;

import app.sabios.core.wallet.domain.command.CreditCoins;
import app.sabios.core.wallet.domain.model.account.CoinAccount;
import app.sabios.core.wallet.domain.model.account.CoinAccountRepository;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntry;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntryRepository;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Credits coins to a user, appending an immutable ledger entry and bumping the
 * {@link CoinAccount} balance in the same transaction.
 *
 * <p><b>Idempotent:</b> if a ledger entry already exists for
 * {@code (userId, refType, refId)} the command is a no-op. This makes
 * AFTER_COMMIT re-deliveries (e.g. re-scored predictions) safe.</p>
 */
@Component
public class CreditCoinsHandler implements CommandHandler<CreditCoins> {

    private final CoinAccountRepository accounts;
    private final CoinLedgerEntryRepository ledger;

    public CreditCoinsHandler(CoinAccountRepository accounts, CoinLedgerEntryRepository ledger) {
        this.accounts = accounts;
        this.ledger = ledger;
    }

    @Override
    public Object handle(CreditCoins command) {
        if (command.amount() <= 0) {
            // Nothing to credit; treat as no-op so callers can pass 0 safely.
            return Map.of("balance", currentBalance(command.userId()), "applied", false);
        }

        if (ledger.existsByRef(command.userId(), command.refType(), command.refId())) {
            return Map.of("balance", currentBalance(command.userId()), "applied", false);
        }

        CoinAccount account = accounts.findBy(command.userId())
            .orElseGet(() -> new CoinAccount(command.userId()));
        account.credit(command.amount());
        accounts.save(account);

        CoinLedgerEntry entry = new CoinLedgerEntry(
            command.userId(),
            CoinReason.of(command.reason()),
            command.amount(),
            command.refType(),
            command.refId(),
            account.balance()
        );
        ledger.save(entry);

        return Map.of("balance", account.balance(), "applied", true);
    }

    private int currentBalance(String userId) {
        return accounts.findBy(userId).map(CoinAccount::balance).orElse(0);
    }
}
