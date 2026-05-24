package app.sabios.core.infrastructure.security;

import app.sabios.core.user.domain.exception.InvalidGoogleTokenException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Set;

/**
 * Validates a Google OAuth {@code id_token} by calling Google's
 * {@code tokeninfo} endpoint and verifying the claims.
 *
 * <p>Lightweight approach — no {@code google-api-client} dependency required.
 * The token is never stored; only the extracted claims are returned.</p>
 *
 * <p>Verified claims:</p>
 * <ul>
 *   <li>{@code aud} matches the configured Google Client ID.</li>
 *   <li>{@code iss} is {@code accounts.google.com} or {@code https://accounts.google.com}.</li>
 *   <li>{@code exp} has not elapsed (Google also enforces this, but we double-check).</li>
 *   <li>{@code email_verified} is {@code true}.</li>
 * </ul>
 */
@Component
public class GoogleIdTokenVerifier {

    private static final Logger log = LoggerFactory.getLogger(GoogleIdTokenVerifier.class);

    private static final String TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo?id_token=";
    private static final Set<String> VALID_ISSUERS = Set.of(
        "accounts.google.com",
        "https://accounts.google.com"
    );
    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(10);

    private final String googleClientId;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public GoogleIdTokenVerifier(
        @Value("${app.auth.google-client-id:}") String googleClientId,
        ObjectMapper objectMapper
    ) {
        this.googleClientId = googleClientId;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();
    }

    /**
     * Validates the id_token and returns the extracted Google claims.
     *
     * @throws InvalidGoogleTokenException on any validation failure
     */
    public GoogleClaims verify(String idToken) {
        if (idToken == null || idToken.isBlank()) {
            throw new InvalidGoogleTokenException();
        }
        if (googleClientId == null || googleClientId.isBlank()) {
            log.error("[google-auth] GOOGLE_CLIENT_ID is not configured — cannot validate token");
            throw new InvalidGoogleTokenException();
        }

        try {
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(TOKENINFO_URL + idToken))
                .timeout(HTTP_TIMEOUT)
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() != 200) {
                log.warn("[google-auth] tokeninfo returned HTTP {}", response.statusCode());
                throw new InvalidGoogleTokenException();
            }

            JsonNode json = objectMapper.readTree(response.body());

            // Verify audience matches our client ID
            String aud = json.path("aud").asText("");
            if (!googleClientId.equals(aud)) {
                log.warn("[google-auth] aud mismatch: expected={}, got={}", googleClientId, aud);
                throw new InvalidGoogleTokenException();
            }

            // Verify issuer
            String iss = json.path("iss").asText("");
            if (!VALID_ISSUERS.contains(iss)) {
                log.warn("[google-auth] invalid iss: {}", iss);
                throw new InvalidGoogleTokenException();
            }

            // Verify expiration
            long exp = json.path("exp").asLong(0);
            if (Instant.ofEpochSecond(exp).isBefore(Instant.now())) {
                log.warn("[google-auth] token expired at {}", exp);
                throw new InvalidGoogleTokenException();
            }

            // Verify email is verified by Google
            String emailVerified = json.path("email_verified").asText("false");
            if (!"true".equals(emailVerified)) {
                log.warn("[google-auth] email not verified by Google");
                throw new InvalidGoogleTokenException();
            }

            String email = json.path("email").asText("");
            String sub = json.path("sub").asText("");
            String name = json.path("name").asText("");
            String picture = json.path("picture").asText(null);

            if (email.isBlank() || sub.isBlank()) {
                log.warn("[google-auth] missing email or sub in tokeninfo response");
                throw new InvalidGoogleTokenException();
            }

            return new GoogleClaims(sub, email, name, picture);

        } catch (InvalidGoogleTokenException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("[google-auth] failed to verify id_token: {}", ex.getMessage(), ex);
            throw new InvalidGoogleTokenException();
        }
    }

    /**
     * Extracted claims from a validated Google id_token.
     */
    public record GoogleClaims(
        String googleId,
        String email,
        String name,
        String picture
    ) {}
}
