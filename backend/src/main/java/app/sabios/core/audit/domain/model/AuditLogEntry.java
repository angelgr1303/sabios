package app.sabios.core.audit.domain.model;

import app.sabios.shared.ddd.AggregateRoot;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/**
 * Append-only security / business audit log.
 *
 * <p>One row per sensitive action. Payload is capped to 2 KB so the table
 * doesn't grow unbounded — callers should record metadata, not full request
 * bodies, and <strong>never</strong> raw passwords or tokens.</p>
 */
@Entity
@Table(
    name = "audit_log_entry",
    indexes = {
        @Index(name = "idx_audit_actor", columnList = "actor_user_id"),
        @Index(name = "idx_audit_action", columnList = "action"),
        @Index(name = "idx_audit_at", columnList = "at")
    }
)
@Access(AccessType.FIELD)
public class AuditLogEntry extends AggregateRoot {

    public static final int MAX_PAYLOAD_LENGTH = 2048;

    @Column(name = "actor_user_id", length = 36)
    private String actorUserId;

    @Column(name = "actor_ip", length = 64)
    private String actorIp;

    @Column(name = "action", nullable = false, length = 80)
    private String action;

    @Column(name = "target", length = 200)
    private String target;

    @Column(name = "payload", length = 2048)
    private String payload;

    @Column(name = "at", nullable = false)
    private LocalDateTime at;

    protected AuditLogEntry() {
        // Hibernate.
    }

    public AuditLogEntry(
        String id,
        String actorUserId,
        String actorIp,
        String action,
        String target,
        String payload,
        LocalDateTime at
    ) {
        super(id);
        this.actorUserId = actorUserId;
        this.actorIp = truncate(actorIp, 64);
        this.action = action;
        this.target = truncate(target, 200);
        this.payload = truncate(payload, MAX_PAYLOAD_LENGTH);
        this.at = at;
    }

    private static String truncate(String value, int max) {
        if (value == null) return null;
        return value.length() <= max ? value : value.substring(0, max);
    }

    public String actorUserId() { return actorUserId; }
    public String actorIp()     { return actorIp; }
    public String action()      { return action; }
    public String target()      { return target; }
    public String payload()     { return payload; }
    public LocalDateTime at()   { return at; }
}
