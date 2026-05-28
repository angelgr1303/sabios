package app.sabios.core.infrastructure.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Thin wrapper around the auth0 java-jwt library.
 *
 * Issues and verifies tokens signed with {@code HMAC256}. Encapsulates claims,
 * algorithm, and issuer so callers don't have to repeat them everywhere.
 *
 * <p>On startup the configured secret is validated:</p>
 * <ul>
 *   <li>Must be at least 32 characters.</li>
 *   <li>Must not be one of the known dev placeholders.</li>
 *   <li>When the {@code prod} Spring profile is active, a failure throws and
 *       the application refuses to boot. Outside {@code prod}, a WARN is
 *       logged but the app starts.</li>
 * </ul>
 */
@Component
public class Oauth0JwtClient {

    private static final Logger log = LoggerFactory.getLogger(Oauth0JwtClient.class);

    /** Known dev placeholders that must NEVER appear in prod. */
    private static final Set<String> KNOWN_WEAK_SECRETS = Set.of(
        "change-me",
        "change-me-in-production",
        "change-me-in-production-use-a-long-random-secret-32chars-min",
        "dev-secret-for-local-only",
        "dev-secret",
        "secret",
        "supersecret",
        "sabios-dev-secret",
        "test-secret"
    );

    private static final int MIN_SECRET_LENGTH = 32;

    private final Algorithm algorithm;
    private final String issuer;
    private final long tokenTtlMinutes;
    private final long refreshTtlDays;
    private final String rawSecret;
    private final Environment environment;

    public Oauth0JwtClient(
        @Value("${app.jwt.secret}") String secret,
        @Value("${app.jwt.issuer}") String issuer,
        @Value("${app.jwt.token-ttl-minutes}") long tokenTtlMinutes,
        @Value("${app.jwt.refresh-ttl-days}") long refreshTtlDays,
        Environment environment
    ) {
        this.algorithm = Algorithm.HMAC256(secret);
        this.issuer = issuer;
        this.tokenTtlMinutes = tokenTtlMinutes;
        this.refreshTtlDays = refreshTtlDays;
        this.rawSecret = secret;
        this.environment = environment;
    }

    @PostConstruct
    void validateSecret() {
        boolean tooShort = rawSecret == null || rawSecret.length() < MIN_SECRET_LENGTH;
        boolean isPlaceholder = rawSecret != null && looksLikeDevPlaceholder(rawSecret);
        boolean weak = tooShort || isPlaceholder;

        if (!weak) return;

        String reason = tooShort
            ? "must be at least " + MIN_SECRET_LENGTH + " characters"
            : "matches a known dev placeholder pattern";
        String message = "JWT secret is weak (" + reason + "). "
            + "Configure JWT_SECRET to a random 32+ character value.";

        if (isProdProfile()) {
            throw new IllegalStateException("Refusing to start: " + message);
        }
        log.warn("[security] {} (allowed only in non-prod profiles).", message);
    }

    private static boolean looksLikeDevPlaceholder(String secret) {
        String lower = secret.toLowerCase(Locale.ROOT);
        if (KNOWN_WEAK_SECRETS.contains(lower)) return true;
        for (String prefix : KNOWN_WEAK_SECRETS) {
            // Catch the "dev-secret-for-local-only-32-chars-min..." shape, where
            // someone padded the placeholder to satisfy the length check.
            if (lower.startsWith(prefix + "-") || lower.startsWith(prefix + "_")) return true;
        }
        if (lower.contains("change-me") || lower.contains("change_me")) return true;
        return false;
    }

    private boolean isProdProfile() {
        String[] active = environment.getActiveProfiles();
        return Arrays.stream(active).anyMatch(p -> "prod".equalsIgnoreCase(p) || "production".equalsIgnoreCase(p));
    }

    public String issueAccessToken(String userId, String email, List<String> roles) {
        return JWT.create()
            .withIssuer(issuer)
            .withSubject(userId)
            .withClaim("email", email)
            .withClaim("roles", roles)
            .withIssuedAt(Instant.now())
            .withExpiresAt(Instant.now().plus(tokenTtlMinutes, ChronoUnit.MINUTES))
            .sign(algorithm);
    }

    public String issueRefreshToken(String userId) {
        return JWT.create()
            .withIssuer(issuer)
            .withSubject(userId)
            .withClaim("type", "refresh")
            // Random jti so every issuance is a distinct token. Without it, two
            // issuances for the same user in the same second produce identical
            // JWTs (subject + second-resolution iat/exp), colliding on the
            // unique token_hash index when both are persisted.
            .withJWTId(UUID.randomUUID().toString())
            .withIssuedAt(Instant.now())
            .withExpiresAt(Instant.now().plus(refreshTtlDays, ChronoUnit.DAYS))
            .sign(algorithm);
    }

    public long refreshTtlDays() {
        return refreshTtlDays;
    }

    public DecodedJWT verify(String token) throws JWTVerificationException {
        JWTVerifier verifier = JWT.require(algorithm).withIssuer(issuer).build();
        return verifier.verify(token);
    }
}
