package app.sabios.core.prediction.infrastructure.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

/**
 * Exposes a {@link Clock} bean so that aggregates / services can take time
 * dependencies explicitly. Tests substitute {@link Clock#fixed} to freeze the
 * timeline.
 *
 * <p>Marked {@code @ConditionalOnMissingBean} so other modules (or tests) can
 * provide a different clock without bean conflicts.
 */
@Configuration
public class ClockConfig {

    @Bean
    @ConditionalOnMissingBean
    public Clock clock() {
        return Clock.systemDefaultZone();
    }
}
