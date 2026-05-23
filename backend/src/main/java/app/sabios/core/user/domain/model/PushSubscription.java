package app.sabios.core.user.domain.model;

import app.sabios.shared.ddd.AggregateRoot;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Aggregate representing a single Web Push subscription endpoint.
 *
 * <p>One row per {@code (user_id, endpoint)} pair. Re-subscribing the same
 * endpoint is an idempotent update (keys may rotate).</p>
 *
 * <p>Stored fields match the browser's {@code PushSubscription} object:
 * <ul>
 *   <li>{@code endpoint} — the push service URL (unique per device+browser).</li>
 *   <li>{@code p256dh} — the client's public key for message encryption.</li>
 *   <li>{@code auth} — the shared auth secret.</li>
 * </ul>
 */
@Entity
@Table(
    name = "push_subscription",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_push_sub_user_endpoint",
        columnNames = {"user_id", "endpoint"}
    ),
    indexes = {
        @Index(name = "idx_push_sub_user", columnList = "user_id")
    }
)
@Access(AccessType.FIELD)
public class PushSubscription extends AggregateRoot {

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "endpoint", nullable = false, columnDefinition = "TEXT")
    private String endpoint;

    @Column(name = "p256dh", nullable = false, length = 512)
    private String p256dh;

    @Column(name = "auth", nullable = false, length = 512)
    private String auth;

    protected PushSubscription() {
        // Hibernate requires a no-arg ctor.
    }

    public PushSubscription(String id, String userId, String endpoint, String p256dh, String auth) {
        super(id);
        this.userId = userId;
        this.endpoint = endpoint;
        this.p256dh = p256dh;
        this.auth = auth;
    }

    /**
     * Update the encryption keys (the browser may rotate them on re-subscribe).
     */
    public void updateKeys(String p256dh, String auth) {
        this.p256dh = p256dh;
        this.auth = auth;
        touch();
    }

    public String userId()   { return userId; }
    public String endpoint() { return endpoint; }
    public String p256dh()   { return p256dh; }
    public String auth()     { return auth; }
}
