package app.sabios.core.user.domain.model;

import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.command.UpdateAvatar;
import app.sabios.core.user.domain.command.UpdateDisplayName;
import app.sabios.core.user.domain.event.UserAvatarUpdated;
import app.sabios.core.user.domain.event.UserDisplayNameUpdated;
import app.sabios.core.user.domain.event.UserEmailVerified;
import app.sabios.core.user.domain.event.UserNotificationPreferencesChanged;
import app.sabios.core.user.domain.event.UserRegistered;
import app.sabios.core.user.domain.event.UserRoleChanged;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import org.hibernate.annotations.ColumnDefault;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.ArrayList;
import java.util.List;

/**
 * The {@code User} aggregate.
 *
 * <p>Stores credentials (BCrypt-hashed) and profile fields. Emails are stored
 * lowercased so the unique index works regardless of how users typed them.
 * Roles default to {@code [ROLE_USER]} on registration and are exposed as an
 * {@code @ElementCollection} for simplicity — admin promotion will add
 * {@code ROLE_ADMIN} to the list via a separate handler.
 */
@Entity
@Table(
    name = "app_user",
    indexes = {
        // ix_app_user_email — explicit index alongside the unique constraint so
        // login lookups (`WHERE email = ?`) hit a non-clustered b-tree on MySQL
        // and so `findByEmail` plans on the same path as `findByEmailAndVerified`.
        @Index(name = "ix_app_user_email", columnList = "email"),
        // ix_app_user_verified_created — admin stats query: count verified vs
        // unverified users by signup date / window for the dashboard funnel.
        @Index(name = "ix_app_user_verified_created", columnList = "email_verified,created_at")
    }
)
@Access(AccessType.FIELD)
public class User extends AggregateRoot {

    @Column(name = "email", nullable = false, unique = true, length = 255)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "display_name", nullable = false, length = 80)
    private String displayName;

    @Column(name = "avatar_url", length = 500)
    private String avatarUrl;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(
        name = "app_user_role",
        joinColumns = @JoinColumn(name = "user_id")
    )
    @Column(name = "role", nullable = false, length = 40)
    private List<String> roles = new ArrayList<>();

    @Column(name = "google_id", length = 255)
    private String googleId;

    /** Apple `sub` (stable per Apple ID + app). Needed because Apple only
     *  shares the email on the FIRST authorization. */
    @Column(name = "apple_id", length = 255)
    private String appleId;

    @Column(name = "auth_provider", nullable = false, length = 20)
    @ColumnDefault("'email'")
    private String authProvider = "email";

    @Column(name = "email_verified", nullable = false)
    @ColumnDefault("false")
    private boolean emailVerified = false;

    @Column(name = "email_notifications_enabled", nullable = false)
    @ColumnDefault("true")
    private boolean emailNotificationsEnabled = true;

    @Column(name = "push_notifications_enabled", nullable = false)
    @ColumnDefault("false")
    private boolean pushNotificationsEnabled = false;

    @Column(name = "display_locale", length = 8, nullable = false)
    @ColumnDefault("'es'")
    private String displayLocale = "es";

    protected User() {
        // Hibernate requires a no-arg ctor.
    }

    /**
     * Creates a brand-new user from a {@link RegisterUser} command together with the
     * pre-hashed password produced by the handler's {@link PasswordEncoder}.
     *
     * Storing the hash here (rather than the raw password) keeps the aggregate
     * free of any password-encoding dependency.
     */
    public User(RegisterUser command, String hashedPassword) {
        super(command.id());
        this.email = normalizeEmail(command.email());
        this.passwordHash = hashedPassword;
        this.displayName = command.displayName();
        this.avatarUrl = null;
        this.googleId = null;
        this.authProvider = "email";
        this.roles = new ArrayList<>(List.of("ROLE_USER"));
        this.emailVerified = false;
        this.emailNotificationsEnabled = true;
        this.pushNotificationsEnabled = false;
        this.displayLocale = "es";

        DomainEventPublisher.publish(new UserRegistered(command));
    }

    /**
     * Creates a user from a Google OAuth sign-in. No password is set — password-
     * based login is disabled for these accounts unless they later set one.
     * Email is pre-verified by Google so the verification flow is skipped.
     */
    public static User fromGoogle(String id, String email, String displayName,
                                  String avatarUrl, String googleId) {
        User user = new User();
        user.id = id;
        user.createdAt = java.time.LocalDateTime.now();
        user.updatedAt = user.createdAt;
        user.email = normalizeEmail(email);
        user.passwordHash = "";
        user.displayName = displayName;
        user.avatarUrl = avatarUrl;
        user.googleId = googleId;
        user.authProvider = "google";
        user.roles = new ArrayList<>(List.of("ROLE_USER"));
        user.emailVerified = true;
        user.emailNotificationsEnabled = true;
        user.pushNotificationsEnabled = false;
        user.displayLocale = "es";
        return user;
    }

    /**
     * Creates a user from Sign in with Apple. No password is set. Apple emails
     * (including private-relay ones) arrive verified, so the verification flow
     * is skipped. No avatar: Apple does not expose one.
     */
    public static User fromApple(String id, String email, String displayName, String appleId) {
        User user = new User();
        user.id = id;
        user.createdAt = java.time.LocalDateTime.now();
        user.updatedAt = user.createdAt;
        user.email = normalizeEmail(email);
        user.passwordHash = "";
        user.displayName = displayName;
        user.avatarUrl = null;
        user.appleId = appleId;
        user.authProvider = "apple";
        user.roles = new ArrayList<>(List.of("ROLE_USER"));
        user.emailVerified = true;
        user.emailNotificationsEnabled = true;
        user.pushNotificationsEnabled = false;
        user.displayLocale = "es";
        return user;
    }

    /**
     * Links an Apple account to an existing user (registered by email or
     * Google). Preserves the password so email + password login keeps working.
     */
    public void linkApple(String appleId) {
        this.appleId = appleId;
        if (!this.emailVerified) {
            this.emailVerified = true;
        }
        touch();
    }

    /**
     * Links a Google account to an existing email-registered user. Preserves
     * the existing password so the user can still log in with email + password.
     */
    public void linkGoogle(String googleId) {
        this.googleId = googleId;
        if ("email".equals(this.authProvider)) {
            this.authProvider = "email";
        }
        if (!this.emailVerified) {
            this.emailVerified = true;
        }
        touch();
    }

    /**
     * Marks the user's email as verified. Idempotent — calling twice is a no-op
     * after the first call. Publishes {@link UserEmailVerified} only on the
     * actual flip so listeners (welcome email) aren't re-fired.
     */
    public void markEmailVerified() {
        if (this.emailVerified) return;
        this.emailVerified = true;
        touch();
        DomainEventPublisher.publish(new UserEmailVerified(this.id));
    }

    public void setEmailPreferences(boolean enabled) {
        if (this.emailNotificationsEnabled == enabled) return;
        this.emailNotificationsEnabled = enabled;
        touch();
        DomainEventPublisher.publish(new UserNotificationPreferencesChanged(
            this.id, this.emailNotificationsEnabled, this.pushNotificationsEnabled
        ));
    }

    public void setPushPreferences(boolean enabled) {
        if (this.pushNotificationsEnabled == enabled) return;
        this.pushNotificationsEnabled = enabled;
        touch();
        DomainEventPublisher.publish(new UserNotificationPreferencesChanged(
            this.id, this.emailNotificationsEnabled, this.pushNotificationsEnabled
        ));
    }

    /**
     * Grants {@code ROLE_ADMIN}. Idempotent — returns silently if the role is
     * already present, so duplicate promotion calls (e.g. on every boot) do
     * not produce noise events. Publishes {@link UserRoleChanged} on the
     * actual flip carrying the post-change role list.
     */
    public void grantAdmin() {
        if (this.roles.contains("ROLE_ADMIN")) return;
        this.roles.add("ROLE_ADMIN");
        touch();
        DomainEventPublisher.publish(new UserRoleChanged(this.id, this.roles));
    }

    /**
     * Revokes {@code ROLE_ADMIN}. Idempotent — returns silently if the role is
     * not currently present. The base {@code ROLE_USER} is preserved so the
     * user can still log in afterwards.
     */
    public void revokeAdmin() {
        if (!this.roles.contains("ROLE_ADMIN")) return;
        this.roles.remove("ROLE_ADMIN");
        touch();
        DomainEventPublisher.publish(new UserRoleChanged(this.id, this.roles));
    }

    /**
     * Used by the RGPD "delete me" flow. Anonymizes PII while keeping the row
     * (and its foreign-key targets) intact so historical predictions / leagues
     * don't break. The hash is set to {@code ""} so password auth fails closed.
     */
    public void anonymize() {
        this.email = "deleted-" + this.id + "@sabios.deleted";
        this.passwordHash = "";
        this.displayName = "Usuario eliminado";
        this.avatarUrl = null;
        this.emailVerified = false;
        this.emailNotificationsEnabled = false;
        this.pushNotificationsEnabled = false;
        touch();
    }

    public void changePassword(String newHashedPassword) {
        this.passwordHash = newHashedPassword;
        touch();
    }

    public void updateDisplayName(UpdateDisplayName command) {
        this.displayName = command.displayName();
        touch();

        DomainEventPublisher.publish(new UserDisplayNameUpdated(command));
    }

    public void updateAvatar(UpdateAvatar command) {
        this.avatarUrl = command.avatarUrl();
        touch();

        DomainEventPublisher.publish(new UserAvatarUpdated(command));
    }

    /**
     * Returns {@code true} when {@code rawPassword} matches the stored BCrypt hash.
     * The encoder is injected so the aggregate stays free of static dependencies.
     */
    public boolean verifyPassword(String rawPassword, PasswordEncoder encoder) {
        if (rawPassword == null) {
            return false;
        }
        return encoder.matches(rawPassword, this.passwordHash);
    }

    public static String normalizeEmail(String email) {
        if (email == null) {
            return null;
        }
        return email.trim().toLowerCase();
    }

    // --- Accessors -------------------------------------------------------------

    public String email() { return email; }
    public String passwordHash() { return passwordHash; }
    public String displayName() { return displayName; }
    public String avatarUrl() { return avatarUrl; }
    public String googleId() { return googleId; }
    public String appleId() { return appleId; }
    public String authProvider() { return authProvider; }
    public List<String> roles() { return List.copyOf(roles); }
    public boolean emailVerified() { return emailVerified; }
    public boolean emailNotificationsEnabled() { return emailNotificationsEnabled; }
    public boolean pushNotificationsEnabled() { return pushNotificationsEnabled; }
    public String displayLocale() { return displayLocale; }

    /** Returns true when this user was created via Google and has no password set. */
    public boolean isGoogleOnlyAccount() {
        return "google".equals(this.authProvider) && (this.passwordHash == null || this.passwordHash.isEmpty());
    }
}
