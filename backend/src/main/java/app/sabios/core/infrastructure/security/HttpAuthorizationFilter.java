package app.sabios.core.infrastructure.security;

import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Parses the {@code Authorization: Bearer <token>} header, validates the JWT,
 * and populates both Spring Security's {@code SecurityContext} and our
 * application {@link Session} with the resolved {@link SessionUser}.
 *
 * Anonymous requests are allowed through the filter untouched — URL-pattern
 * based role enforcement in {@code SecurityConfiguration} will reject them
 * when they hit protected endpoints.
 */
@Component
public class HttpAuthorizationFilter extends OncePerRequestFilter {

    private static final String AUTH_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    private final Oauth0JwtClient jwtClient;
    private final Session session;

    public HttpAuthorizationFilter(Oauth0JwtClient jwtClient, Session session) {
        this.jwtClient = jwtClient;
        this.session = session;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader(AUTH_HEADER);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length());
            try {
                DecodedJWT jwt = jwtClient.verify(token);
                SessionUser user = toSessionUser(jwt);
                session.set(user);

                List<SimpleGrantedAuthority> authorities = user.roles().stream()
                    .map(SimpleGrantedAuthority::new)
                    .toList();
                UsernamePasswordAuthenticationToken auth =
                    new UsernamePasswordAuthenticationToken(user, null, authorities);
                SecurityContextHolder.getContext().setAuthentication(auth);
            } catch (JWTVerificationException ex) {
                // Invalid/expired token — leave request anonymous.
                SecurityContextHolder.clearContext();
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.getWriter().write("{\"errors\":[{\"code\":\"TOKEN_EXPIRED\",\"message\":\"Token expired\"}]}");
                return;
            }
        }

        try {
            chain.doFilter(request, response);
        } finally {
            session.clear();
            SecurityContextHolder.clearContext();
        }
    }

    private SessionUser toSessionUser(DecodedJWT jwt) {
        String id = jwt.getSubject();
        String email = jwt.getClaim("email").asString();
        List<String> roles = jwt.getClaim("roles").asList(String.class);
        return new SessionUser(id, email, roles != null ? roles : List.of());
    }
}
