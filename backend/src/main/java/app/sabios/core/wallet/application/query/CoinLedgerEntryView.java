package app.sabios.core.wallet.application.query;

import app.sabios.core.wallet.domain.model.coin.CoinLedgerEntry;

import java.time.LocalDateTime;

/**
 * Read model: one row of a user's coin ledger history.
 */
public record CoinLedgerEntryView(
    String id,
    String reason,
    int delta,
    String refType,
    String refId,
    int balanceAfter,
    LocalDateTime createdAt
) {
    public static CoinLedgerEntryView from(CoinLedgerEntry e) {
        return new CoinLedgerEntryView(
            e.id(),
            e.reason().value(),
            e.delta(),
            e.refType(),
            e.refId(),
            e.balanceAfter(),
            e.createdAt()
        );
    }
}
