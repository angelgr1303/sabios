package app.sabios.core.infrastructure.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Thin wrapper around the auth0 java-jwt library.
 *
 * Issues and verifies tokens signed with {@code HMAC256}. Encapsulates claims,
 * algorithm, and issuer so callers don't have to repeat them everywhere.
 */
@Component
public class Oauth0JwtClient {

    private final Algorithm algorithm;
    private final String issuer;
    private final long tokenTtlMinutes;
    private final long refreshTtlDays;

    public Oauth0JwtClient(
        @Value("${app.jwt.secret}") String secret,
        @Value("${app.jwt.issuer}") String issuer,
        @Value("${app.jwt.token-ttl-minutes}") long tokenTtlMinutes,
        @Value("${app.jwt.refresh-ttl-days}") long refreshTtlDays
    ) {
        this.algorithm = Algorithm.HMAC256(secret);
        this.issuer = issuer;
        this.tokenTtlMinutes = tokenTtlMinutes;
        this.refreshTtlDays = refreshTtlDays;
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
            .withIssuedAt(Instant.now())
            .withExpiresAt(Instant.now().plus(refreshTtlDays, ChronoUnit.DAYS))
            .sign(algorithm);
    }

    public DecodedJWT verify(String token) throws JWTVerificationException {
        JWTVerifier verifier = JWT.require(algorithm).withIssuer(issuer).build();
        return verifier.verify(token);
    }
}
