package app.sabios.shared.infrastructure.cache;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * In-process cache wiring for hot public read endpoints.
 *
 * <p>Caffeine is single-node only. When Sabios scales horizontally (and the
 * football-data sync starts evicting on multiple instances) this should be
 * swapped for a Redis-backed CacheManager so all replicas observe evictions.
 * The named caches and TTLs defined here remain the source of truth — only
 * the {@code CacheManager} bean wiring changes.</p>
 *
 * <p>Caches:
 * <ul>
 *   <li>{@code public-teams} — 5 min · 10 entries (team list, by-group, by-id).</li>
 *   <li>{@code public-players} — 5 min · 10 entries (player list, by-team).</li>
 *   <li>{@code public-matches} — 1 min · 50 entries (filtered match lists).</li>
 *   <li>{@code public-tournament} — 5 min · 5 entries (current tournament view).</li>
 *   <li>{@code scoring-rules} — 1 min · 100 entries (rule catalog).</li>
 * </ul>
 *
 * <p><strong>Eviction:</strong> the football-data sync handlers
 * (SyncMatchesHandler, SyncTeamsHandler) evict on commit through
 * {@code @CacheEvict} on the application services they call. Admin write
 * actions on these aggregates should call {@link #publicCaches()} via
 * {@code CacheManager.getCache(...).clear()} when bulk-changing data.</p>
 */
@Configuration
@EnableCaching
public class CacheConfig {

    public static final String PUBLIC_TEAMS = "public-teams";
    public static final String PUBLIC_PLAYERS = "public-players";
    public static final String PUBLIC_MATCHES = "public-matches";
    public static final String PUBLIC_TOURNAMENT = "public-tournament";
    public static final String SCORING_RULES = "scoring-rules";

    public static List<String> publicCaches() {
        return List.of(PUBLIC_TEAMS, PUBLIC_PLAYERS, PUBLIC_MATCHES, PUBLIC_TOURNAMENT, SCORING_RULES);
    }

    @Bean
    public CacheManager cacheManager() {
        SimpleCacheManager manager = new SimpleCacheManager();
        manager.setCaches(List.of(
            build(PUBLIC_TEAMS,      5, TimeUnit.MINUTES, 10),
            build(PUBLIC_PLAYERS,    5, TimeUnit.MINUTES, 10),
            build(PUBLIC_MATCHES,    1, TimeUnit.MINUTES, 50),
            build(PUBLIC_TOURNAMENT, 5, TimeUnit.MINUTES, 5),
            build(SCORING_RULES,     1, TimeUnit.MINUTES, 100)
        ));
        return manager;
    }

    private static CaffeineCache build(String name, long ttl, TimeUnit unit, long maxSize) {
        return new CaffeineCache(name,
            Caffeine.newBuilder()
                .expireAfterWrite(ttl, unit)
                .maximumSize(maxSize)
                .recordStats()
                .build()
        );
    }
}
