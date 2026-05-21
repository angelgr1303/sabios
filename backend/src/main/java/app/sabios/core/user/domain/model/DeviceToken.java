package app.sabios.core.user.domain.model;

import app.sabios.shared.ddd.AggregateRoot;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

/**
 * Aggregate representing a single push-notification target.
 *
 * <p>One row per {@code (user_id, token)} pair. Re-registering the same token
 * just bumps {@code lastSeenAt} so the dedupe behaviour remains O(1).</p>
 */
@Entity
@Table(
    name = "device_token",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_device_token_user_token",
        columnNames = {"user_id", "token"}
    ),
    indexes = {
        @Index(name = "idx_device_token_user", columnList = "user_id")
    }
)
@Access(AccessType.FIELD)
public class DeviceToken extends AggregateRoot {

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "token", nullable = false, length = 512)
    private String token;

    @Embedded
    private DevicePlatform platform;

    @Column(name = "last_seen_at", nullable = false)
    private LocalDateTime lastSeenAt;

    protected DeviceToken() {
        // Hibernate requires a no-arg ctor.
    }

    public DeviceToken(String id, String userId, String token, DevicePlatform platform) {
        super(id);
        this.userId = userId;
        this.token = token;
        this.platform = platform;
        this.lastSeenAt = LocalDateTime.now();
    }

    public void seenNow() {
        this.lastSeenAt = LocalDateTime.now();
        touch();
    }

    public String userId()              { return userId; }
    public String token()               { return token; }
    public DevicePlatform platform()    { return platform; }
    public LocalDateTime lastSeenAt()   { return lastSeenAt; }
}
