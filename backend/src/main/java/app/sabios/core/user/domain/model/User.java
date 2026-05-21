package app.sabios.core.user.domain.model;

import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.command.UpdateAvatar;
import app.sabios.core.user.domain.command.UpdateDisplayName;
import app.sabios.core.user.domain.event.UserAvatarUpdated;
import app.sabios.core.user.domain.event.UserDisplayNameUpdated;
import app.sabios.core.user.domain.event.UserRegistered;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;
import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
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
@Table(name = "app_user")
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
        this.roles = new ArrayList<>(List.of("ROLE_USER"));

        DomainEventPublisher.publish(new UserRegistered(command));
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
    public List<String> roles() { return List.copyOf(roles); }
}
