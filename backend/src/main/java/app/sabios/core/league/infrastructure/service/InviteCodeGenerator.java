package app.sabios.core.league.infrastructure.service;

import app.sabios.core.league.domain.model.LeagueRepository;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;

/**
 * Generates a unique 6-character {@code [A-Z0-9]} invite code.
 *
 * <p>The space is {@code 36^6 ≈ 2.18B} possibilities, plenty for the lifetime
 * of the app. Collisions are still possible (birthday paradox) so the
 * generator retries up to {@value #MAX_ATTEMPTS} times before giving up.</p>
 *
 * <p>Ambiguous glyphs are intentionally <strong>kept</strong> in the alphabet
 * (no removal of {@code O}, {@code 0}, {@code I}, {@code 1}). Codes are
 * transmitted via deeplinks, not typed by hand.</p>
 */
@Component
public class InviteCodeGenerator {

    private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final int CODE_LENGTH = 6;
    private static final int MAX_ATTEMPTS = 5;

    private final LeagueRepository repository;
    private final SecureRandom random = new SecureRandom();

    public InviteCodeGenerator(LeagueRepository repository) {
        this.repository = repository;
    }

    public String next() {
        for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            String candidate = generate();
            if (repository.findByInviteCode(candidate).isEmpty()) {
                return candidate;
            }
        }
        throw new IllegalStateException(
            "Could not allocate a unique invite code after " + MAX_ATTEMPTS + " attempts.");
    }

    private String generate() {
        StringBuilder sb = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }
}
