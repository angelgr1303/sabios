package app.sabios.core.user.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/**
 * Append-only log used to dedupe outbound notifications.
 *
 * <p>The kickoff-digest scheduler writes one row per {@code (userId, kind,
 * keyId)} so it never spams the same digest twice. Not a domain aggregate —
 * no behaviour beyond a write-and-check.</p>
 */
@Entity
@Table(
    name = "notification_log",
    indexes = {
        // idx_notification_log_user_kind — dedupe lookups `WHERE user_id = ?
        // AND kind = ?` from the kickoff-digest scheduler.
        @Index(name = "idx_notification_log_user_kind", columnList = "user_id,kind"),
        // idx_notification_log_key — exact-key dedupe (one row per
        // (user, kind, keyId)). Unique so concurrent dispatchers collide cleanly.
        @Index(name = "idx_notification_log_key", columnList = "user_id,kind,key_id", unique = true),
        // idx_notification_log_kind_sent — admin / ops report ordering
        // recent notifications by kind across users for the last N minutes.
        @Index(name = "idx_notification_log_kind_sent", columnList = "kind,user_id,sent_at")
    }
)
@Access(AccessType.FIELD)
public class NotificationLog {

    @Id
    @Column(length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "user_id", length = 36, nullable = false)
    private String userId;

    @Column(name = "kind", length = 64, nullable = false)
    private String kind;

    @Column(name = "key_id", length = 80, nullable = false)
    private String keyId;

    @Column(name = "sent_at", nullable = false)
    private LocalDateTime sentAt;

    protected NotificationLog() {
        // Hibernate requires a no-arg ctor.
    }

    public NotificationLog(String id, String userId, String kind, String keyId) {
        this.id = id;
        this.userId = userId;
        this.kind = kind;
        this.keyId = keyId;
        this.sentAt = LocalDateTime.now();
    }

    public String id()                  { return id; }
    public String userId()              { return userId; }
    public String kind()                { return kind; }
    public String keyId()               { return keyId; }
    public LocalDateTime sentAt()       { return sentAt; }
}
