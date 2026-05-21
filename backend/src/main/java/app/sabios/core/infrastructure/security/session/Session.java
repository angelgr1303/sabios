package app.sabios.core.infrastructure.security.session;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

/**
 * Holds the current {@link SessionUser} bound to the request thread.
 *
 * Controllers read the current user via {@link #me(HttpServletRequest)}.
 * The filter chain populates it via {@link #set(SessionUser)} and clears it
 * in a {@code finally} block via {@link #clear()}.
 */
@Component
public class Session {

    private static final ThreadLocal<SessionUser> CURRENT = new ThreadLocal<>();

    public void set(SessionUser user) {
        CURRENT.set(user);
    }

    public void clear() {
        CURRENT.remove();
    }

    /**
     * Returns the current user, or {@code null} for anonymous requests.
     *
     * @param request unused but kept in the signature to make call sites
     *                self-documenting — {@code Session.me(request)} reads nicely
     *                from a controller method.
     */
    public SessionUser me(HttpServletRequest request) {
        return CURRENT.get();
    }

    public SessionUser meOrNull() {
        return CURRENT.get();
    }
}
