package app.sabios.core.admin.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Admin operation: grant {@code ROLE_ADMIN} to the user with the given id.
 * Idempotent on the receiving aggregate.
 */
public record GrantAdminRole(String userId) implements Command {}
