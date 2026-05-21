package app.sabios.core.security.domain.model;

import app.sabios.shared.ddd.AggregateRoot;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;

/**
 * Server-side record of an issued refresh token.
 *
 * <p>We never store the raw token, only its SHA-256 hash, so a database leak
 * cannot be replayed against the auth endpoints. The aggregate enforces the
 * one-shot rotation rule: once {@code revokedAt} is set, re-use is treated
 * as token theft and the entire user's session should be invalidated by the
 * caller.</p>
 */
@Entity
@Table(
    name = "refresh_token",
    indexes = {
        @Index(name = "idx_refresh_token_hash", columnList = "token_hash", unique = true),
        @Index(name = "idx_refresh_token_user", columnList = "user_id")
    }
)
@Access(AccessType.FIELD)
public class RefreshToken extends AggregateRoot {

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "token_hash", nullable = false, length = 64, unique = true)
    private String tokenHash;

    @Column(name = "issued_at", nullable = false)
    private LocalDateTime issuedAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "revoked_at")
    private LocalDateTime revokedAt;

    protected RefreshToken() {
        // Hibernate.
    }

    public RefreshToken(
        String id,
        String userId,
        String tokenHash,
        LocalDateTime issuedAt,
        LocalDateTime expiresAt
    ) {
        super(id);
        this.userId = userId;
        this.tokenHash = tokenHash;
        this.issuedAt = issuedAt;
        this.expiresAt = expiresAt;
        this.revokedAt = null;
    }

    public boolean isRevoked() {
        return revokedAt != null;
    }

    public boolean isExpired(LocalDateTime now) {
        return expiresAt != null && now.isAfter(expiresAt);
    }

    public boolean isUsable(LocalDateTime now) {
        return !isRevoked() && !isExpired(now);
    }

    public void revoke(LocalDateTime now) {
        if (revokedAt != null) return;
        this.revokedAt = now;
        touch();
    }

    public static String hash(String rawToken) {
        if (rawToken == null) return null;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    public String userId()              { return userId; }
    public String tokenHash()           { return tokenHash; }
    public LocalDateTime issuedAt()     { return issuedAt; }
    public LocalDateTime expiresAt()    { return expiresAt; }
    public LocalDateTime revokedAt()    { return revokedAt; }
}
