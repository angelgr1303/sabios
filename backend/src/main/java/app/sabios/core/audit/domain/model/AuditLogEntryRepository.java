package app.sabios.core.audit.domain.model;

import java.util.List;

public interface AuditLogEntryRepository {

    AuditLogEntry save(AuditLogEntry entry);

    List<AuditLogEntry> findRecent(int limit);

    List<AuditLogEntry> findByActor(String userId, int page, int size);
}
