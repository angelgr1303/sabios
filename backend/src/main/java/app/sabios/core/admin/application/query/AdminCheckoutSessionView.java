package app.sabios.core.admin.application.query;

import java.time.LocalDateTime;

/**
 * Flat read model for the admin Pagos table. Surfaces the Stripe session
 * identifier alongside the related league + user so admins can resolve
 * "this payment never landed" tickets without hopping to Stripe Dashboard.
 */
public record AdminCheckoutSessionView(
    String id,
    String stripeSessionId,
    String leagueId,
    String leagueName,
    String userId,
    String userEmail,
    String status,
    LocalDateTime createdAt,
    LocalDateTime completedAt
) {}
