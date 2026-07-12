package app.sabios.core.admin.application.query;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Flat read model for the admin Usuarios table. {@code leagueCount} = number
 * of leagues owned by the user; {@code predictionCount} = total predictions
 * across all leagues; {@code membershipCount} = number of active memberships
 * (leagues they belong to, including owned ones); {@code leagues} = names of
 * those active-membership leagues, for display in the admin table.
 */
public record AdminUserView(
    String id,
    String email,
    String displayName,
    String avatarUrl,
    boolean emailVerified,
    List<String> roles,
    LocalDateTime createdAt,
    long leagueCount,
    long membershipCount,
    long predictionCount,
    int coinBalance,
    List<String> leagues
) {}
