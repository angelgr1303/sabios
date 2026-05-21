package app.sabios.core.prediction.infrastructure.config;

import app.sabios.core.prediction.application.scoring.MatchSnapshot;
import app.sabios.core.prediction.application.scoring.MatchSnapshotProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Stub bean wiring for the {@link MatchSnapshotProvider} port.
 *
 * <p><strong>TODO(merge):</strong> the tournament context owns the real
 * adapter (it has access to the {@code Match} aggregate). At merge time the
 * leader removes this stub or makes it the explicit fallback for tests.
 * The {@code @ConditionalOnMissingBean} guarantees a real implementation
 * supersedes this one automatically.
 */
@Configuration
public class MatchSnapshotProviderStubConfig {

    @Bean
    @ConditionalOnMissingBean
    public MatchSnapshotProvider matchSnapshotProviderStub() {
        return matchId -> {
            throw new IllegalStateException(
                "No MatchSnapshotProvider implementation wired. "
                    + "Expected the tournament context to supply one. "
                    + "matchId=" + matchId
            );
        };
    }
}
