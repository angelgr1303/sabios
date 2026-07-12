package app.sabios.core.infrastructure.security;

import app.sabios.core.user.domain.exception.InvalidAppleTokenException;
import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.KeyFactory;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Validates a Sign in with Apple {@code identityToken} (an RS256 JWT) against
 * Apple's published JWKS, mirroring the dependency-free style of
 * {@link GoogleIdTokenVerifier} (no apple/oauth client library).
 *
 * <p>Verified claims:</p>
 * <ul>
 *   <li>Signature — RS256 with the JWKS key matching the token's {@code kid}.</li>
 *   <li>{@code iss} is {@code https://appleid.apple.com}.</li>
 *   <li>{@code aud} matches the configured bundle id ({@code app.sabios}).</li>
 *   <li>{@code exp} has not elapsed.</li>
 * </ul>
 *
 * <p>The JWKS is cached in memory for 24h (Apple rotates keys rarely); on a
 * {@code kid} miss the cache is refreshed once before failing, so a rotation
 * never locks users out.</p>
 */
@Component
public class AppleIdTokenVerifier {

    private static final Logger log = LoggerFactory.getLogger(AppleIdTokenVerifier.class);

    private static final String JWKS_URL = "https://appleid.apple.com/auth/keys";
    private static final String APPLE_ISSUER = "https://appleid.apple.com";
    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(10);
    private static final long JWKS_TTL_MILLIS = Duration.ofHours(24).toMillis();

    private final String bundleId;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    private final Map<String, RSAPublicKey> keysByKid = new ConcurrentHashMap<>();
    private final AtomicLong keysFetchedAt = new AtomicLong(0);

    public AppleIdTokenVerifier(
        @Value("${app.auth.apple-bundle-id:app.sabios}") String bundleId,
        ObjectMapper objectMapper
    ) {
        this.bundleId = bundleId;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();
    }

    /** Verified subset of the Apple id token claims. */
    public record AppleClaims(String appleId, String email, boolean emailVerified) {}

    /**
     * Validates the identity token and returns the extracted claims.
     *
     * @throws InvalidAppleTokenException on any validation failure
     */
    public AppleClaims verify(String identityToken) {
        if (identityToken == null || identityToken.isBlank()) {
            throw new InvalidAppleTokenException();
        }
        try {
            DecodedJWT unverified = JWT.decode(identityToken);
            RSAPublicKey key = keyFor(unverified.getKeyId());
            DecodedJWT jwt = JWT.require(Algorithm.RSA256(key, null))
                .withIssuer(APPLE_ISSUER)
                .withAudience(bundleId)
                .build()
                .verify(identityToken);

            if (jwt.getExpiresAtAsInstant() == null || jwt.getExpiresAtAsInstant().isBefore(Instant.now())) {
                throw new InvalidAppleTokenException();
            }

            String sub = jwt.getSubject();
            if (sub == null || sub.isBlank()) {
                throw new InvalidAppleTokenException();
            }
            String email = jwt.getClaim("email").asString();
            // Apple lo manda como boolean o como string "true" segun el flujo.
            boolean emailVerified = "true".equalsIgnoreCase(String.valueOf(
                jwt.getClaim("email_verified").as(Object.class)));
            return new AppleClaims(sub, email, emailVerified);
        } catch (InvalidAppleTokenException e) {
            throw e;
        } catch (Exception e) {
            log.warn("[apple-auth] identity token rejected: {}", e.getMessage());
            throw new InvalidAppleTokenException();
        }
    }

    /** Returns the RSA key for {@code kid}, refreshing the JWKS cache on miss/expiry. */
    private RSAPublicKey keyFor(String kid) throws Exception {
        boolean stale = System.currentTimeMillis() - keysFetchedAt.get() > JWKS_TTL_MILLIS;
        if (stale || !keysByKid.containsKey(kid)) {
            refreshKeys();
        }
        RSAPublicKey key = keysByKid.get(kid);
        if (key == null) {
            throw new InvalidAppleTokenException();
        }
        return key;
    }

    private synchronized void refreshKeys() throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(JWKS_URL))
            .timeout(HTTP_TIMEOUT)
            .GET()
            .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            log.warn("[apple-auth] JWKS endpoint returned HTTP {}", response.statusCode());
            throw new InvalidAppleTokenException();
        }
        JsonNode keys = objectMapper.readTree(response.body()).path("keys");
        KeyFactory factory = KeyFactory.getInstance("RSA");
        Base64.Decoder b64 = Base64.getUrlDecoder();
        for (JsonNode k : keys) {
            if (!"RSA".equals(k.path("kty").asText())) continue;
            BigInteger modulus = new BigInteger(1, b64.decode(k.path("n").asText()));
            BigInteger exponent = new BigInteger(1, b64.decode(k.path("e").asText()));
            RSAPublicKey publicKey = (RSAPublicKey) factory.generatePublic(
                new RSAPublicKeySpec(modulus, exponent));
            keysByKid.put(k.path("kid").asText(), publicKey);
        }
        keysFetchedAt.set(System.currentTimeMillis());
    }
}
