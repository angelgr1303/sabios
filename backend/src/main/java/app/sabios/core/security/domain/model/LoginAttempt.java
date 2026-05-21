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
 * Single login-attempt audit row.
 *
 * <p>Stores {@code emailHash} (SHA-256 of the lowercased email) — not the
 * email itself — so a leaked attempts table cannot be reversed back into
 * the user directory. Combined with {@code ip} this lets us implement
 * per-account and per-IP lockout.</p>
 */
@Entity
@Table(
    name = "login_attempt",
    indexes = {
        @Index(name = "idx_login_attempt_email_at", columnList = "email_hash,attempted_at"),
        @Index(name = "idx_login_attempt_ip_at", columnList = "ip,attempted_at")
    }
)
@Access(AccessType.FIELD)
public class LoginAttempt extends AggregateRoot {

    @Column(name = "email_hash", nullable = false, length = 64)
    private String emailHash;

    @Column(name = "ip", length = 64)
    private String ip;

    @Column(name = "successful", nullable = false)
    private boolean successful;

    @Column(name = "attempted_at", nullable = false)
    private LocalDateTime attemptedAt;

    protected LoginAttempt() {
        // Hibernate.
    }

    public LoginAttempt(String id, String emailHash, String ip, boolean successful, LocalDateTime attemptedAt) {
        super(id);
        this.emailHash = emailHash;
        this.ip = ip;
        this.successful = successful;
        this.attemptedAt = attemptedAt;
    }

    /**
     * SHA-256 hash of the lowercased, trimmed email. Returns lowercase hex.
     */
    public static String hashEmail(String email) {
        if (email == null) return "";
        String normalized = email.trim().toLowerCase();
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(normalized.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            // SHA-256 is required by every JVM; this can't happen.
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    public String emailHash()              { return emailHash; }
    public String ip()                     { return ip; }
    public boolean successful()            { return successful; }
    public LocalDateTime attemptedAt()     { return attemptedAt; }
}
