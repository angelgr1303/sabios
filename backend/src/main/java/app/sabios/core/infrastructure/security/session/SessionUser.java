package app.sabios.core.infrastructure.security.session;

import java.util.List;
import java.util.Objects;

/**
 * The authenticated user for the current HTTP request, built from a validated JWT.
 *
 * Immutable value object. Access it via {@link Session#me(jakarta.servlet.http.HttpServletRequest)}
 * or via the {@code ThreadLocal} injected by {@code HttpAuthorizationFilter}.
 */
public final class SessionUser {

    private final String id;
    private final String email;
    private final List<String> roles;

    public SessionUser(String id, String email, List<String> roles) {
        this.id = id;
        this.email = email;
        this.roles = List.copyOf(roles);
    }

    public String id() { return id; }
    public String email() { return email; }
    public List<String> roles() { return roles; }

    public boolean hasRole(String role) {
        return roles.contains(role);
    }

    public boolean isAdmin() { return hasRole("ROLE_ADMIN"); }
    public boolean isUser()  { return hasRole("ROLE_USER"); }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof SessionUser other)) return false;
        return Objects.equals(id, other.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
