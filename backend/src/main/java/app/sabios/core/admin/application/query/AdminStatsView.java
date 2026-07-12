package app.sabios.core.admin.application.query;

/**
 * Aggregate KPI view served by {@code GET /api/v1/admin/stats}.
 *
 * <p>All values are derived from lightweight {@code SELECT COUNT(...)} queries
 * across the user / league / prediction / checkout repos — no entity graphs
 * are loaded.</p>
 */
public record AdminStatsView(
    long totalUsers,
    long deletedUsers,
    long verifiedUsers,
    long paidUsers,
    long totalLeagues,
    long freeLeagues,
    long proLeagues,
    long platinumLeagues,
    long totalPredictions,
    long totalCheckouts,
    long completedCheckouts,
    long totalRevenueCents,
    long last7DaysSignups,
    long last7DaysPaidConversions
) {}
