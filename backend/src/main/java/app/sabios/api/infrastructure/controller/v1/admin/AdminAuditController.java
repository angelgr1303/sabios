package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.admin.application.query.AdminPageResponse;
import app.sabios.core.audit.domain.model.AuditLogEntry;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/audit-log")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAuditController {

    @PersistenceContext
    private EntityManager em;

    @GetMapping
    public AdminPageResponse<Map<String, Object>> list(
        @RequestParam(value = "page", defaultValue = "0") int page,
        @RequestParam(value = "size", defaultValue = "30") int size,
        @RequestParam(value = "action", required = false) String action
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));

        StringBuilder where = new StringBuilder();
        if (action != null && !action.isBlank()) {
            where.append(" WHERE a.action = :action");
        }

        String countHql = "SELECT COUNT(a) FROM AuditLogEntry a" + where;
        String dataHql = "SELECT a FROM AuditLogEntry a" + where + " ORDER BY a.at DESC";

        var countQuery = em.createQuery(countHql, Long.class);
        var dataQuery = em.createQuery(dataHql, AuditLogEntry.class);

        if (action != null && !action.isBlank()) {
            countQuery.setParameter("action", action);
            dataQuery.setParameter("action", action);
        }

        long total = countQuery.getSingleResult();
        List<AuditLogEntry> entries = dataQuery
            .setFirstResult(safePage * safeSize)
            .setMaxResults(safeSize)
            .getResultList();

        List<Map<String, Object>> rows = entries.stream().map(e -> Map.<String, Object>of(
            "id", e.id(),
            "action", e.action(),
            "actorUserId", e.actorUserId() != null ? e.actorUserId() : "",
            "actorIp", e.actorIp() != null ? e.actorIp() : "",
            "target", e.target() != null ? e.target() : "",
            "payload", e.payload() != null ? e.payload() : "",
            "at", e.at().toString()
        )).toList();

        return new AdminPageResponse<>(rows, total, safePage, safeSize);
    }
}
