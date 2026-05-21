package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.admin.application.query.AdminPageResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Placeholder admin Audit endpoint. Returns an empty page until the
 * security-agent ships the {@code audit_log} table. The frontend renders an
 * "available soon" card on this route — no errors surface.
 *
 * <p>TODO(merge): replace this stub with a real {@code AdminAuditLogService}
 * once the security agent's PR lands. Shape: {@code id, actorId, action,
 * entityType, entityId, metadataJson, occurredAt}.</p>
 */
@RestController
@RequestMapping("/api/v1/admin/audit-log")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAuditController {

    @GetMapping
    public AdminPageResponse<Map<String, Object>> list(
        @RequestParam(value = "page", defaultValue = "0") int page,
        @RequestParam(value = "size", defaultValue = "25") int size
    ) {
        return new AdminPageResponse<>(List.of(), 0L, page, size);
    }
}
