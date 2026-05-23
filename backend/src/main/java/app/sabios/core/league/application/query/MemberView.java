package app.sabios.core.league.application.query;

import java.time.LocalDateTime;

/**
 * Read model for a member listing.
 *
 * <p>{@code displayName} is currently left blank — it would require a join on
 * {@code app_user} which is owned by the {@code user} bounded context (built
 * by another agent and not yet present in this worktree).</p>
 *
 * <p>TODO(merge): join {@code app_user} for {@code displayName}. The leader
 * will swap the HQL projection to include the user's display name after the
 * {@code user/} context is merged.</p>
 */
public class MemberView {

    public String userId;
    public String displayName;
    public String avatarUrl;
    public String role;
    public String status;
    public LocalDateTime joinedAt;

    public MemberView(
        String userId,
        String displayName,
        String avatarUrl,
        String role,
        String status,
        LocalDateTime joinedAt
    ) {
        this.userId = userId;
        this.displayName = displayName;
        this.avatarUrl = avatarUrl;
        this.role = role;
        this.status = status;
        this.joinedAt = joinedAt;
    }
}
