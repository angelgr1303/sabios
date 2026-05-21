package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin operation: revoke {@code ROLE_ADMIN} from the user with the given id.
 * Idempotent on the receiving aggregate.
 */
public record RevokeAdminRole(String userId) implements Command {}
