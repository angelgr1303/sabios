package app.sabios.core.user.domain.model;

import app.sabios.shared.ddd.AggregateRoot;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/**
 * One-shot token used to reset a user's password.
 *
 * <p>Issued by {@code POST /auth/forgot-password} (silently, even when the
 * email is unknown — we never leak which addresses are registered) and
 * consumed by {@code POST /auth/reset-password}. Expires after 1 hour.</p>
 */
@Entity
@Table(
    name = "password_reset_token",
    indexes = {
        @Index(name = "idx_prt_token", columnList = "token", unique = true),
        @Index(name = "idx_prt_user_id", columnList = "user_id")
    }
)
@Access(AccessType.FIELD)
public class PasswordResetToken extends AggregateRoot {

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "token", nullable = false, length = 64, unique = true)
    private String token;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "consumed_at")
    private LocalDateTime consumedAt;

    protected PasswordResetToken() {
        // Hibernate requires a no-arg ctor.
    }

    public PasswordResetToken(String id, String userId, String token, LocalDateTime expiresAt) {
        super(id);
        this.userId = userId;
        this.token = token;
        this.expiresAt = expiresAt;
        this.consumedAt = null;
    }

    public boolean isConsumed() {
        return consumedAt != null;
    }

    public boolean isExpired(LocalDateTime now) {
        return now.isAfter(expiresAt);
    }

    public boolean isUsable(LocalDateTime now) {
        return !isConsumed() && !isExpired(now);
    }

    public void consume(LocalDateTime now) {
        if (isConsumed()) return;
        this.consumedAt = now;
        touch();
    }

    public String userId()              { return userId; }
    public String token()               { return token; }
    public LocalDateTime expiresAt()    { return expiresAt; }
    public LocalDateTime consumedAt()   { return consumedAt; }
}
