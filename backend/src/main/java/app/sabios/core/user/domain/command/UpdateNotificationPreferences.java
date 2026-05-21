package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Command to set the email + push notification toggles in one go.
 *
 * <p>Both fields are required so the FE can do a single round-trip on the
 * settings screen. The aggregate is the only place that emits the
 * "preferences changed" event, so a no-op call (same values) is silent.</p>
 */
public record UpdateNotificationPreferences(
    String userId,
    boolean email,
    boolean push
) implements Command {}
