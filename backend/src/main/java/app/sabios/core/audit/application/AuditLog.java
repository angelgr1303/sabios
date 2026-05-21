package app.sabios.core.audit.application;

import app.sabios.core.audit.domain.model.AuditLogEntry;
import app.sabios.core.audit.domain.model.AuditLogEntryRepository;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.shared.infrastructure.http.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Application service for writing audit records.
 *
 * <p>Persisted in a {@link Propagation#REQUIRES_NEW} transaction so audit
 * writes don't get rolled back together with a failing business transaction
 * — e.g. logging "LOGIN_FAILURE" must succeed even when the login itself
 * throws.</p>
 *
 * <p>Never log raw credentials. Payload is metadata only.</p>
 */
@Service
public class AuditLog {

    private static final Logger log = LoggerFactory.getLogger(AuditLog.class);

    private final AuditLogEntryRepository repository;
    private final Session session;

    public AuditLog(AuditLogEntryRepository repository, Session session) {
        this.repository = repository;
        this.session = session;
    }

    /**
     * Record an audit entry. The actor is pulled from the current
     * {@link Session}; pass a non-null {@code request} so the IP is captured.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String action, String target, String payload, HttpServletRequest request) {
        try {
            SessionUser me = session.meOrNull();
            String actorUserId = me != null ? me.id() : null;
            String ip = ClientIpResolver.resolve(request);

            AuditLogEntry entry = new AuditLogEntry(
                UUID.randomUUID().toString(),
                actorUserId,
                ip,
                action,
                target,
                payload,
                LocalDateTime.now()
            );
            repository.save(entry);
        } catch (Exception ex) {
            // Never let the audit layer break the caller.
            log.warn("Failed to record audit entry action={} target={}: {}", action, target, ex.getMessage());
        }
    }

    /** Record an audit entry attributed to an explicit actor (e.g. login flow before session is bound). */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordAs(
        String actorUserId,
        String action,
        String target,
        String payload,
        HttpServletRequest request
    ) {
        try {
            String ip = ClientIpResolver.resolve(request);
            AuditLogEntry entry = new AuditLogEntry(
                UUID.randomUUID().toString(),
                actorUserId,
                ip,
                action,
                target,
                payload,
                LocalDateTime.now()
            );
            repository.save(entry);
        } catch (Exception ex) {
            log.warn("Failed to record audit entry (recordAs) action={}: {}", action, ex.getMessage());
        }
    }
}
