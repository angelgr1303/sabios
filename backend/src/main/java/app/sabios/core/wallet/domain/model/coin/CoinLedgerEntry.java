package app.sabios.core.wallet.domain.model.coin;

import app.sabios.shared.ddd.AggregateRoot;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.util.UUID;

/**
 * Append-only coin ledger entry. Each row is one immutable movement (signed
 * {@code delta}) against a user's {@link app.sabios.core.wallet.domain.model.account.CoinAccount}.
 *
 * <p><b>Append-only:</b> there are NO mutators after construction. History is
 * the source of truth — {@code balanceFor(userId)} sums {@code delta}, while
 * {@code balanceAfter} is a denormalized snapshot of the running balance taken
 * at write time (useful for rendering history without re-summing).</p>
 *
 * <p><b>Idempotency:</b> the unique constraint {@code ux_coin_idempotency
 * (user_id, ref_type, ref_id)} guarantees a given external event (e.g. a
 * scored prediction) credits coins at most once.</p>
 */
@Entity
@Table(
    name = "coin_ledger_entry",
    uniqueConstraints = @UniqueConstraint(
        name = "ux_coin_idempotency",
        columnNames = {"user_id", "ref_type", "ref_id"}
    ),
    indexes = {
        // ix_coin_ledger_user — powers balanceFor(userId) and the paged
        // history listing (WHERE user_id = ? ORDER BY created_at DESC).
        @Index(name = "ix_coin_ledger_user", columnList = "user_id,created_at")
    }
)
@Access(AccessType.FIELD)
public class CoinLedgerEntry extends AggregateRoot {

    @Column(name = "user_id", length = 36, nullable = false, updatable = false)
    private String userId;

    @Embedded
    private CoinReason reason;

    /** Signed amount: positive = credit, negative = debit. */
    @Column(name = "delta", nullable = false, updatable = false)
    private int delta;

    @Column(name = "ref_type", length = 32, nullable = false, updatable = false)
    private String refType;

    // Widened from 64 → 128 for composite refs like
    // "{leagueId}:{competition}:{matchday}:{userId}" (matchday-rank / streak),
    // which can exceed 64 chars (two UUIDs + separators). columnDefinition keeps
    // the ALTER painless under hbm2ddl=update on legacy rows.
    @Column(name = "ref_id", length = 128, nullable = false, updatable = false,
            columnDefinition = "varchar(128) not null")
    private String refId;

    /** Running balance immediately after applying this entry. */
    @Column(name = "balance_after", nullable = false, updatable = false)
    private int balanceAfter;

    protected CoinLedgerEntry() {
        // Hibernate requires a no-arg ctor.
    }

    public CoinLedgerEntry(String userId, CoinReason reason, int delta,
                           String refType, String refId, int balanceAfter) {
        super(UUID.randomUUID().toString());
        this.userId = userId;
        this.reason = reason;
        this.delta = delta;
        this.refType = refType;
        this.refId = refId;
        this.balanceAfter = balanceAfter;
    }

    public String userId()       { return userId; }
    public CoinReason reason()   { return reason; }
    public int delta()           { return delta; }
    public String refType()      { return refType; }
    public String refId()        { return refId; }
    public int balanceAfter()    { return balanceAfter; }
}
