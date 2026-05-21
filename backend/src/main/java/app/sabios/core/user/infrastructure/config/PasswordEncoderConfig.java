package app.sabios.core.user.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/**
 * Exposes a {@link BCryptPasswordEncoder} bean that handlers and the {@code User}
 * aggregate use to hash and verify passwords.
 *
 * <p>Cost (strength) is configurable via {@code app.security.bcrypt-strength};
 * default is 12, which is roughly 250 ms / hash on a modern x86 core. The
 * Spring default of 10 is too low for a production app exposed to credential
 * stuffing.</p>
 */
@Configuration
public class PasswordEncoderConfig {

    @Bean
    public BCryptPasswordEncoder passwordEncoder(
        @Value("${app.security.bcrypt-strength:12}") int strength
    ) {
        // Clamp to the BCrypt-supported range to avoid bizarre errors if
        // someone sets a wild value in the environment.
        int safe = Math.max(4, Math.min(strength, 31));
        return new BCryptPasswordEncoder(safe);
    }
}
