package app.sabios.core.league.domain.model;

import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.command.CustomizeLeague;
import app.sabios.core.league.domain.command.DeleteLeague;
import app.sabios.core.league.domain.command.RenameLeague;
import app.sabios.core.league.domain.command.UpdateLeagueSettings;
import app.sabios.core.league.domain.command.UpgradeLeagueToPro;
import app.sabios.core.league.domain.event.LeagueCreated;
import app.sabios.core.league.domain.event.LeagueCustomized;
import app.sabios.core.league.domain.event.LeagueDeleted;
import app.sabios.core.league.domain.event.LeagueRenamed;
import app.sabios.core.league.domain.event.LeagueReopenChanged;
import app.sabios.core.league.domain.event.LeagueSettingsChanged;
import app.sabios.core.league.domain.event.LeagueTierChangedByAdmin;
import app.sabios.core.league.domain.event.LeagueUpgradedToPro;
import app.sabios.core.league.domain.exception.LeagueNameTooShortException;
import app.sabios.core.league.domain.exception.LeagueRequiresPlatinumException;
import app.sabios.core.league.domain.exception.LeagueRequiresProException;
import app.sabios.core.league.domain.exception.NotLeagueOwnerException;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/**
 * Aggregate root representing a user-created porra (sweepstakes) league.
 *
 * <p>Ownership is modelled as a plain String {@code ownerUserId} — there is no
 * JPA foreign key to the {@code User} table because the {@code user} bounded
 * context is owned by another agent. Cross-context links live at the data
 * level via id references, never via JPA associations.</p>
 *
 * <p>The {@code maxMembers} cap is materialised onto the row so reading a
 * league never requires consulting the tier-config Spring component. It is
 * recomputed on upgrade.</p>
 */
@Entity
@Table(
    name = "league",
    indexes = {
        // ix_league_owner — `findByOwner(ownerUserId)` lists every league owned
        // by a single user; without this we full-scan as the league count grows.
        @Index(name = "ix_league_owner", columnList = "owner_user_id"),
        // ix_league_invite_code — duplicates the unique constraint at index level
        // so the join path used by `findByInviteCode` is forced through the
        // covering index rather than a back-table lookup.
        @Index(name = "ix_league_invite_code", columnList = "invite_code"),
        // ix_league_tier_created — admin dashboard "leagues by tier" report
        // (group by tier ordered by createdAt desc).
        @Index(name = "ix_league_tier_created", columnList = "tier,created_at")
    }
)
@Access(AccessType.FIELD)
public class League extends AggregateRoot {

    @Column(nullable = false, length = 30)
    private String name;

    @Column(name = "owner_user_id", nullable = false, length = 36)
    private String ownerUserId;

    @Column(name = "invite_code", nullable = false, length = 6, unique = true)
    private String inviteCode;

    @Embedded
    private LeagueTier tier;

    @Column(name = "max_members", nullable = false)
    private int maxMembers;

    @Column(name = "crest_emoji", length = 8)
    private String crestEmoji;

    @Column(name = "banner_color", length = 9)
    private String bannerColor;

    @Column(name = "motto", length = 80)
    private String motto;

    @Column(name = "crest_image_url", length = 255)
    private String crestImageUrl;

    // --- Reopen flags ----------------------------------------------------------
    // SAFETY INVARIANT: both default to false. The columnDefinition default lets
    // existing rows survive an hbm2ddl=update with a NOT NULL false, so nothing
    // already-closed reopens on its own. Only an explicit owner action flips them.

    @Column(name = "globals_reopened", nullable = false, columnDefinition = "boolean default false")
    private boolean globalsReopened;

    @Column(name = "groups_reopened", nullable = false, columnDefinition = "boolean default false")
    private boolean groupsReopened;

    // --- Club-competitions + coin economy --------------------------------------
    // SAFETY: competition_code defaults to 'WC' and coins_enabled to false so
    // every existing league survives hbm2ddl=update as a World-Cup league with
    // the coin economy OFF — byte-for-byte legacy behaviour.

    @Column(name = "competition_code", length = 16, nullable = false,
        columnDefinition = "varchar(16) default 'WC'")
    private String competitionCode;

    @Column(name = "coins_enabled", nullable = false, columnDefinition = "boolean default false")
    private boolean coinsEnabled;

    /**
     * football-data season id this league plays (bound at creation to the
     * competition's current season). When that season's last match finishes the
     * league turns VIEW-ONLY (archive: chart + prediction history stay visible,
     * every mutation is rejected). {@code null} = legacy row, backfilled by
     * {@code OnAppReadyBindLeagueSeasonSpringListener}.
     */
    @Column(name = "season_id")
    private Integer seasonId;

    // --- Season splits (tramos) ------------------------------------------------
    // SAFETY: defaults to 1 (no tramos) so every existing league survives
    // hbm2ddl=update as a single full-season league — byte-for-byte legacy
    // behaviour. Only meaningful for club competitions (PD/CL); the WC path
    // never reads it. Editable only BEFORE the season starts (gated in the
    // handler via PredictionStartGate), matching the rest of the pre-start config.

    @Column(name = "splits", nullable = false, columnDefinition = "int default 1")
    private int splits;

    // --- Allowed coin purchases (power-ups) ------------------------------------
    // SAFETY: a comma-separated list of the power-up types the owner allows to be
    // bought with SabiCoins. Defaults to ALL six types so every existing league
    // survives hbm2ddl=update with every power-up allowed — byte-for-byte legacy
    // behaviour. A null/blank value is ALSO treated as "all allowed" (legacy) by
    // isPurchaseAllowed, so legacy rows are safe even before the column backfills.
    @Column(name = "allowed_purchases", length = 255, nullable = false,
        columnDefinition = "varchar(255) default 'sabotage,shield,repick,double_or_nothing,spy,paid_place'")
    private String allowedPurchases;

    /** Default allow-all CSV — every coin-spend power-up enabled (legacy behaviour). */
    private static final String ALL_PURCHASES =
        "sabotage,shield,repick,double_or_nothing,spy,paid_place";

    protected League() {
        // Hibernate requires a no-arg ctor.
    }

    public League(CreateLeague command, String inviteCode, int freeMaxMembers) {
        super(command.id());
        validateName(command.name());
        this.name = command.name();
        this.ownerUserId = command.ownerUserId();
        this.inviteCode = inviteCode;
        this.tier = LeagueTier.free();
        this.maxMembers = freeMaxMembers;
        this.crestEmoji = command.crestEmoji();
        this.bannerColor = command.bannerColor();
        this.motto = null;
        this.globalsReopened = false;
        this.groupsReopened = false;
        this.competitionCode = normalizeCompetition(command.competitionCode());
        this.coinsEnabled = command.coinsEnabled();
        this.splits = normalizeSplits(command.splits(), this.competitionCode);
        this.allowedPurchases = ALL_PURCHASES;

        DomainEventPublisher.publish(new LeagueCreated(command));
    }

    /**
     * Binds the league to a football-data season. Set-once semantics: called by
     * the create handler (current season at creation) and by the legacy backfill
     * runner; re-binding an already-bound league is a no-op so the archive state
     * of past seasons can never be un-frozen by a later sync.
     */
    public void bindSeason(Integer seasonId) {
        if (this.seasonId != null || seasonId == null) {
            return;
        }
        this.seasonId = seasonId;
        touch();
    }

    /** Allowed competitions: WC (legacy default), PD (LaLiga), CL (Champions). */
    private static String normalizeCompetition(String code) {
        if (code == null || code.isBlank()) return "WC";
        String upper = code.trim().toUpperCase();
        if (!upper.equals("WC") && !upper.equals("PD") && !upper.equals("CL")) {
            throw new IllegalArgumentException("Unsupported competition code: " + code);
        }
        return upper;
    }

    /**
     * True for the only competition with tramos (LaLiga / {@code PD}). Champions
     * ({@code CL}) is a club competition but deliberately has NO tramos: it
     * normalises to a single full-season window via {@link #normalizeSplits} and
     * its split changes are rejected in {@link #updateSettings}.
     */
    private static boolean isClubCompetition(String competitionCode) {
        return "PD".equals(competitionCode);
    }

    /**
     * Normalises the requested split count. Only club competitions may have
     * tramos; the World Cup is always a single window (1). Allowed club values
     * are 1 (none), 3 or 4 — anything else is rejected so a crafted payload can
     * never produce an absurd number of windows.
     */
    private static int normalizeSplits(Integer requested, String competitionCode) {
        if (requested == null || !isClubCompetition(competitionCode)) {
            return 1;
        }
        if (requested != 1 && requested != 3 && requested != 4) {
            throw new IllegalArgumentException("Unsupported split count: " + requested);
        }
        return requested;
    }

    /** The six coin-spend power-up types the owner can toggle on/off per league. */
    private static final java.util.Set<String> KNOWN_PURCHASES = java.util.Set.of(
        "sabotage", "shield", "repick", "double_or_nothing", "spy", "paid_place");

    /**
     * Normalises a requested allowed-purchases CSV into a clean, ordered, de-duped
     * CSV of only known power-up types. Unknown tokens are dropped so a crafted
     * payload can never persist a bogus type. An empty/blank request means "none
     * allowed" (the owner turned everything off), which is a valid configuration.
     */
    private static String normalizePurchases(String csv) {
        if (csv == null || csv.isBlank()) {
            return "";
        }
        // Keep the canonical declaration order for a stable, comparable value.
        return java.util.Arrays.stream(ALL_PURCHASES.split(","))
            .filter(t -> java.util.Arrays.stream(csv.split(","))
                .map(s -> s.trim().toLowerCase())
                .anyMatch(t::equals))
            .reduce((a, b) -> a + "," + b)
            .orElse("");
    }

    private String currentPurchasesCsv() {
        // A null/blank stored value is the legacy "all allowed" default.
        return (allowedPurchases == null || allowedPurchases.isBlank())
            ? ALL_PURCHASES : allowedPurchases;
    }

    /**
     * True when the given coin-spend power-up type may be bought in this league.
     * A null/blank stored value is the legacy default of "all allowed", so every
     * existing league keeps every power-up enabled until the owner opts out.
     */
    public boolean isPurchaseAllowed(String powerUpType) {
        if (powerUpType == null) {
            return false;
        }
        if (allowedPurchases == null || allowedPurchases.isBlank()) {
            return true; // legacy default: everything allowed
        }
        String needle = powerUpType.trim().toLowerCase();
        return java.util.Arrays.stream(allowedPurchases.split(","))
            .map(s -> s.trim().toLowerCase())
            .anyMatch(needle::equals);
    }

    public void rename(RenameLeague command) {
        if (!ownerUserId.equals(command.requesterUserId())) {
            throw new NotLeagueOwnerException(id, command.requesterUserId());
        }
        validateName(command.name());
        this.name = command.name();
        touch();

        DomainEventPublisher.publish(new LeagueRenamed(command));
    }

    public void customize(CustomizeLeague command) {
        if (!ownerUserId.equals(command.requesterUserId())) {
            throw new NotLeagueOwnerException(id, command.requesterUserId());
        }
        // Any PAID tier (PRO or PLATINUM) can customize — PLATINUM is a superset
        // of PRO. Using isPro() alone wrongly rejected PLATINUM leagues (409).
        if (!tier.isPaid()) {
            throw new LeagueRequiresProException(id);
        }
        if (command.crestEmoji() != null) this.crestEmoji = command.crestEmoji();
        if (command.bannerColor() != null) this.bannerColor = command.bannerColor();
        if (command.motto() != null)       this.motto = command.motto();
        touch();

        DomainEventPublisher.publish(new LeagueCustomized(command));
    }

    /**
     * Owner-only per-league configuration update from the settings (gear) menu.
     *
     * <p>Applies only the non-null fields of the command. Currently the only
     * configurable field is {@code coinsEnabled}. The competition a league is
     * bound to is IMMUTABLE and is deliberately not touched here.</p>
     *
     * <p>No-ops (no event) when nothing actually changes, mirroring
     * {@link #setGlobalsReopened(boolean, String)}, so a redundant save never
     * re-emits {@link LeagueSettingsChanged}.</p>
     */
    public void updateSettings(UpdateLeagueSettings command) {
        if (!ownerUserId.equals(command.requesterUserId())) {
            throw new NotLeagueOwnerException(id, command.requesterUserId());
        }
        boolean changed = false;
        if (command.coinsEnabled() != null && this.coinsEnabled != command.coinsEnabled()) {
            this.coinsEnabled = command.coinsEnabled();
            changed = true;
        }
        if (command.splits() != null) {
            int requested = normalizeSplits(command.splits(), this.competitionCode);
            if (requested != this.splits) {
                // The pre-start gate (the season must not have begun) is enforced
                // by the handler — the aggregate has no view of the fixture list.
                this.splits = requested;
                changed = true;
            }
        }
        // Allowed coin purchases: null = "no change" (like coinsEnabled). May be
        // edited ANY time — it is not a pre-start-only setting.
        if (command.allowedPurchases() != null) {
            String normalized = normalizePurchases(command.allowedPurchases());
            if (!normalized.equals(currentPurchasesCsv())) {
                this.allowedPurchases = normalized;
                changed = true;
            }
        }
        if (!changed) {
            return;
        }
        touch();
        DomainEventPublisher.publish(
            new LeagueSettingsChanged(id, this.coinsEnabled, this.allowedPurchases));
    }

    /**
     * Owner-only authorization check + raise {@link LeagueDeleted}. The actual
     * row removal happens in the handler via the repository — this method only
     * authorizes and emits the event so cross-context listeners can wipe their
     * own per-league state {@code AFTER_COMMIT}.
     */
    public void delete(DeleteLeague command) {
        if (!ownerUserId.equals(command.requesterUserId())) {
            throw new NotLeagueOwnerException(id, command.requesterUserId());
        }
        DomainEventPublisher.publish(new LeagueDeleted(command));
    }

    public void upgradeToPro(UpgradeLeagueToPro command, int newMaxMembers) {
        LeagueTier purchased = LeagueTier.paidOrPro(command.tier());
        if (this.tier.equals(purchased)) {
            // Idempotent: a duplicate webhook should not blow up.
            return;
        }
        this.tier = purchased;
        this.maxMembers = newMaxMembers;
        touch();

        DomainEventPublisher.publish(new LeagueUpgradedToPro(command));
    }

    /**
     * Admin-driven tier flip (no payment). Allows both upgrades and
     * downgrades; idempotent when the requested tier equals the current one.
     *
     * <p>{@code newMaxMembers} is passed in as an int so the aggregate stays
     * free of the Spring tier-config component.</p>
     */
    public void applyAdminTier(LeagueTier newTier, int newMaxMembers) {
        if (this.tier.equals(newTier)) {
            return;
        }
        String previous = this.tier.value();
        this.tier = newTier;
        this.maxMembers = newMaxMembers;
        touch();

        DomainEventPublisher.publish(new LeagueTierChangedByAdmin(this.id, previous, newTier.value()));
    }

    private static void validateName(String name) {
        if (name == null) {
            throw new LeagueNameTooShortException("null");
        }
        String trimmed = name.trim();
        if (trimmed.length() < 3 || trimmed.length() > 30) {
            throw new LeagueNameTooShortException(name);
        }
    }

    // --- Accessors -------------------------------------------------------------

    public String name()           { return name; }
    public String ownerUserId()    { return ownerUserId; }
    public String inviteCode()     { return inviteCode; }
    public LeagueTier tier()       { return tier; }
    public int maxMembers()        { return maxMembers; }
    public String crestEmoji()     { return crestEmoji; }
    public String bannerColor()    { return bannerColor; }
    public String motto()          { return motto; }
    public String crestImageUrl()  { return crestImageUrl; }
    public boolean globalsReopened() { return globalsReopened; }
    public boolean groupsReopened()  { return groupsReopened; }
    public String competitionCode()  { return competitionCode != null ? competitionCode : "WC"; }
    public Integer seasonId()        { return seasonId; }
    public boolean coinsEnabled()    { return coinsEnabled; }
    /** Number of season tramos (1 = none). Only club leagues ever differ from 1. */
    public int splits()              { return splits < 1 ? 1 : splits; }
    /** CSV of allowed coin-spend power-ups; legacy null/blank means "all allowed". */
    public String allowedPurchases() { return currentPurchasesCsv(); }

    /**
     * Owner-only, PLATINUM-only toggle for the tournament-wide (global)
     * predictions reopen flag. No-ops (no event) when already at the requested
     * value so a duplicate request never re-emits {@link LeagueReopenChanged}.
     */
    public void setGlobalsReopened(boolean reopened, String requesterUserId) {
        requireOwnerAndPlatinum(requesterUserId);
        if (this.globalsReopened == reopened) {
            return;
        }
        this.globalsReopened = reopened;
        touch();
        DomainEventPublisher.publish(
            new LeagueReopenChanged(id, LeagueReopenScope.GLOBALS, reopened));
    }

    /**
     * Owner-only, PLATINUM-only toggle for the per-group predictions reopen
     * flag. No-ops (no event) when already at the requested value.
     */
    public void setGroupsReopened(boolean reopened, String requesterUserId) {
        requireOwnerAndPlatinum(requesterUserId);
        if (this.groupsReopened == reopened) {
            return;
        }
        this.groupsReopened = reopened;
        touch();
        DomainEventPublisher.publish(
            new LeagueReopenChanged(id, LeagueReopenScope.GROUPS, reopened));
    }

    private void requireOwnerAndPlatinum(String requesterUserId) {
        if (!ownerUserId.equals(requesterUserId)) {
            throw new NotLeagueOwnerException(id, requesterUserId);
        }
        if (!tier.isPlatinum()) {
            throw new LeagueRequiresPlatinumException(id);
        }
    }

    /**
     * Updates the league's custom crest image URL. Only PLATINUM leagues
     * may have a custom image; the caller must enforce this precondition
     * before invoking.
     */
    public void updateCrestImage(String requesterUserId, String imageUrl) {
        if (!ownerUserId.equals(requesterUserId)) {
            throw new NotLeagueOwnerException(id, requesterUserId);
        }
        if (!tier.isPlatinum()) {
            throw new app.sabios.core.league.domain.exception.LeagueRequiresPlatinumException(id);
        }
        this.crestImageUrl = imageUrl;
        touch();
    }
}
