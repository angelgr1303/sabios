package app.sabios.core.admin.application.query;

import java.time.LocalDateTime;

/**
 * Flat read model for the admin Ligas table. {@code memberCount} counts only
 * memberships with status = {@code active}.
 *
 * <p>The constructor takes positional args so {@code LeagueHibernateRepository}
 * can project directly via HQL {@code SELECT new ... AdminLeagueView(...)}.</p>
 */
public record AdminLeagueView(
    String id,
    String name,
    String tier,
    String ownerUserId,
    String ownerEmail,
    long memberCount,
    String inviteCode,
    LocalDateTime createdAt,
    int maxMembers,
    String crestEmoji,
    String bannerColor,
    String motto,
    String competitionCode,
    boolean coinsEnabled
) {}
