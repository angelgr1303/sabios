package app.sabios.core.audit.infrastructure;

import app.sabios.core.audit.domain.model.AuditLogEntry;
import app.sabios.core.audit.domain.model.AuditLogEntryRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class AuditLogEntryHibernateRepository
        extends HibernateRepository<AuditLogEntry>
        implements AuditLogEntryRepository {

    public AuditLogEntryHibernateRepository() {
        super(AuditLogEntry.class);
    }

    @Override
    public List<AuditLogEntry> findRecent(int limit) {
        return em.createQuery(
                "SELECT a FROM AuditLogEntry a ORDER BY a.at DESC",
                AuditLogEntry.class
            )
            .setMaxResults(Math.max(1, limit))
            .getResultList();
    }

    @Override
    public List<AuditLogEntry> findByActor(String userId, int page, int size) {
        return em.createQuery(
                "SELECT a FROM AuditLogEntry a WHERE a.actorUserId = :uid ORDER BY a.at DESC",
                AuditLogEntry.class
            )
            .setParameter("uid", userId)
            .setFirstResult(Math.max(0, page) * Math.max(1, size))
            .setMaxResults(Math.max(1, size))
            .getResultList();
    }
}
