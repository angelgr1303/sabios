package app.sabios.core.ingestion.infrastructure.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Enables Spring's scheduling support so {@link app.sabios.core.ingestion.infrastructure.schedule.IngestionScheduler}
 * fires at the configured interval.
 */
@Configuration
@EnableScheduling
public class IngestionConfig {
}
