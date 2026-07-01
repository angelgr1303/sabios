package app.sabios.core.wallet.application.command;

import app.sabios.core.wallet.domain.command.ClaimVideoReward;
import app.sabios.core.wallet.domain.exception.DailyVideoRewardCapReachedException;
import app.sabios.core.wallet.domain.model.account.CoinAccount;
import app.sabios.core.wallet.domain.model.account.CoinAccountRepository;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntry;
import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntryRepository;
import app.sabios.core.wallet.domain.model.coin.CoinReason;
import app.sabios.core.wallet.infrastructure.config.CoinRewardConfig;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Map;

/**
 * Credits the rewarded-video coins to a user, enforcing a per-user-per-calendar
 * -day cap (app timezone) so watching ads can never cannibalize pack sales.
 *
 * <p>The cap is authoritative here — the client button is only a UX hint. We
 * count today's {@code reward_video} ledger entries; on the {@code (cap+1)}-th
 * claim we throw {@link DailyVideoRewardCapReachedException} (no credit, no
 * row). Each daily claim writes a distinct {@code refId} ({@code date#slot}) so
 * the {@code ux_coin_idempotency} constraint also guards against a concurrent
 * double-credit landing in the same slot.</p>
 */
@Component
public class ClaimVideoRewardHandler implements CommandHandler<ClaimVideoReward> {

    private final CoinAccountRepository accounts;
    private final CoinLedgerEntryRepository ledger;
    private final CoinRewardConfig rewards;
    private final Clock clock;

    public ClaimVideoRewardHandler(CoinAccountRepository accounts,
                                   CoinLedgerEntryRepository ledger,
                                   CoinRewardConfig rewards,
                                   Clock clock) {
        this.accounts = accounts;
        this.ledger = ledger;
        this.rewards = rewards;
        this.clock = clock;
    }

    @Override
    public Object handle(ClaimVideoReward command) {
        int cap = rewards.videoDailyCap();
        LocalDate today = LocalDate.now(clock);
        int used = ledger.countByUserAndReasonSince(
            command.userId(), CoinReason.REWARD_VIDEO, today.atStartOfDay());

        if (used >= cap) {
            throw new DailyVideoRewardCapReachedException(cap);
        }

        int amount = rewards.videoReward();
        CoinAccount account = accounts.findBy(command.userId())
            .orElseGet(() -> new CoinAccount(command.userId()));
        account.credit(amount);
        accounts.save(account);

        // Distinct per-slot ref so re-tries / concurrent claims can't double up.
        String refId = today + "#" + (used + 1);
        CoinLedgerEntry entry = new CoinLedgerEntry(
            command.userId(),
            CoinReason.rewardVideo(),
            amount,
            CoinReason.REWARD_VIDEO,
            refId,
            account.balance()
        );
        ledger.save(entry);

        int usedNow = used + 1;
        return Map.of(
            "applied", true,
            "granted", amount,
            "reward", amount,
            "balance", account.balance(),
            "cap", cap,
            "usedToday", usedNow,
            "remaining", Math.max(0, cap - usedNow)
        );
    }
}
