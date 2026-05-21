package app.sabios.shared.infrastructure.async;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

/**
 * Async executor wiring.
 *
 * <p>Notification listeners (email / push) are dispatched on a dedicated pool
 * named {@code notification-async} so they never tie up the request-handling
 * thread that produced the event. {@code @TransactionalEventListener(AFTER_COMMIT)}
 * still guarantees ordering relative to the commit — async only shifts the
 * downstream work off the publisher's thread.</p>
 *
 * <p>Sizing: {@code core=4}, {@code max=10}, {@code queue=500}. The pool grows
 * past 4 only when the queue is saturated, so steady-state traffic uses 4
 * workers with bounded memory.</p>
 */
@Configuration
@EnableAsync
public class AsyncConfig {

    public static final String NOTIFICATION_EXECUTOR = "notification-async";

    @Value("${app.async.notification.core-pool-size:4}")
    private int corePoolSize;

    @Value("${app.async.notification.max-pool-size:10}")
    private int maxPoolSize;

    @Value("${app.async.notification.queue-capacity:500}")
    private int queueCapacity;

    @Bean(name = NOTIFICATION_EXECUTOR)
    public Executor notificationExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(corePoolSize);
        executor.setMaxPoolSize(maxPoolSize);
        executor.setQueueCapacity(queueCapacity);
        executor.setThreadNamePrefix("notify-");
        // CallerRunsPolicy: when the queue is full, fall back to running on
        // the caller thread rather than dropping the notification.
        executor.setRejectedExecutionHandler(new java.util.concurrent.ThreadPoolExecutor.CallerRunsPolicy());
        executor.initialize();
        return executor;
    }
}
