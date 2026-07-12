package app.sabios.core.league.application.query;

/**
 * Read model for {@code League} list endpoints.
 *
 * <p>Public fields, constructor takes flat positional args so HQL can project
 * via {@code SELECT new ...LeagueSummaryView(l.id, l.name, l.tier.value, ...)}
 * including a subquery for {@code memberCount}.</p>
 */
public class LeagueSummaryView {

    public String id;
    public String name;
    public String tier;
    public long memberCount;
    public String ownerUserId;
    public String crestEmoji;
    public String bannerColor;
    public String motto;
    public String inviteCode;
    public String crestImageUrl;
    public boolean globalsReopened;
    public boolean groupsReopened;
    public String competitionCode;
    public boolean coinsEnabled;
    public int splits;
    /** CSV of allowed coin-spend power-ups; legacy null/blank means "all allowed". */
    public String allowedPurchases;

    /**
     * True when the league's bound season has fully finished → the league is a
     * view-only ARCHIVE (chart + prediction history readable, every mutation
     * rejected server-side). NOT part of the HQL projection — enriched by the
     * controller via {@code LeagueSeasonState} after fetching.
     */
    public boolean seasonFinished;

    public LeagueSummaryView(
        String id,
        String name,
        String tier,
        long memberCount,
        String ownerUserId,
        String crestEmoji,
        String bannerColor,
        String motto,
        String inviteCode,
        String crestImageUrl,
        boolean globalsReopened,
        boolean groupsReopened,
        String competitionCode,
        boolean coinsEnabled,
        int splits,
        String allowedPurchases
    ) {
        this.id = id;
        this.name = name;
        this.tier = tier;
        this.memberCount = memberCount;
        this.ownerUserId = ownerUserId;
        this.crestEmoji = crestEmoji;
        this.bannerColor = bannerColor;
        this.motto = motto;
        this.inviteCode = inviteCode;
        this.crestImageUrl = crestImageUrl;
        this.globalsReopened = globalsReopened;
        this.groupsReopened = groupsReopened;
        this.competitionCode = competitionCode;
        this.coinsEnabled = coinsEnabled;
        this.splits = splits;
        this.allowedPurchases = allowedPurchases;
    }
}
