package app.sabios.core.infrastructure.security;

import app.sabios.shared.infrastructure.http.ClientIpResolver;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.Refill;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Per-IP rate limiting filter backed by Bucket4j.
 *
 * <p>Buckets are kept in-memory ({@link ConcurrentHashMap}). This is the right
 * answer for a single-node deployment. <strong>TODO(scaling):</strong> when
 * we run more than one backend instance, swap this to {@code bucket4j-redis}
 * (or move limiting to Cloudflare / the API gateway) so the limits are shared.
 *
 * <p>Buckets older than the cleanup window are reaped lazily on hit so the
 * map can't grow unbounded under credential-stuffing attacks.
 */
@Component
@Order(1) // Run before the JWT filter so unauthenticated bursts are also limited.
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

    /**
     * Bucket policy: number of tokens and refill window. Tokens regenerate
     * over the entire window using a "greedy" refill so callers see a steady
     * trickle rather than full bursts at the top of each minute.
     */
    private record Policy(String name, long capacity, Duration window) {
        Bandwidth toBandwidth() {
            return Bandwidth.classic(capacity, Refill.greedy(capacity, window));
        }
    }

    private static final Policy AUTH_POLICY = new Policy("auth", 10, Duration.ofMinutes(1));
    private static final Policy PREDICTION_POLICY = new Policy("prediction", 60, Duration.ofMinutes(1));
    private static final Policy ADMIN_POLICY = new Policy("admin", 100, Duration.ofMinutes(1));

    /**
     * Stricter policy for endpoints that trigger email sends (anti-spam).
     * 3 requests per minute — enough for legitimate users, tight enough to
     * stop abuse.
     */
    private static final Policy EMAIL_TRIGGER_POLICY = new Policy("email", 3, Duration.ofMinutes(1));

    /** Paths matched literally. */
    private static final Map<String, Policy> EXACT_AUTH_PATHS = Map.of(
        "/api/v1/auth/login", AUTH_POLICY,
        "/api/v1/auth/register", AUTH_POLICY,
        "/api/v1/auth/forgot-password", EMAIL_TRIGGER_POLICY,
        "/api/v1/auth/reset-password", AUTH_POLICY,
        "/api/v1/auth/resend-verification", EMAIL_TRIGGER_POLICY,
        "/api/v1/auth/refresh", AUTH_POLICY,
        "/api/v1/auth/verify-email", AUTH_POLICY
    );

    /** Paths matched literally for non-auth surfaces. */
    private static final Map<String, Policy> EXACT_OTHER_PATHS = Map.of(
        "/api/v1/user/predictions/place", PREDICTION_POLICY
    );

    /** Prefixes matched with {@code startsWith}. */
    private static final List<Map.Entry<String, Policy>> PREFIX_PATHS = List.of(
        Map.entry("/api/v1/admin/", ADMIN_POLICY)
    );

    /**
     * Webhooks bypass rate limiting — Stripe retries on a backoff and getting
     * 429'd interferes with idempotent delivery.
     */
    private static final List<String> BYPASS_PREFIXES = List.of(
        "/api/v1/webhook/",
        "/api/v1/stripe/webhook"
    );

    /**
     * Maximum number of tracked IPs. Beyond this, the map is fully cleared
     * to prevent memory exhaustion under distributed credential-stuffing.
     */
    private static final int MAX_BUCKETS = 50_000;

    /** Keyed by "policyName:ip". */
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();
    private final boolean enabled;

    public RateLimitFilter(@Value("${app.security.rate-limit.enabled:true}") boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!enabled) {
            chain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        if (isBypassed(path)) {
            chain.doFilter(request, response);
            return;
        }

        Policy policy = resolvePolicy(path);
        if (policy == null) {
            chain.doFilter(request, response);
            return;
        }

        String ip = ClientIpResolver.resolve(request);
        String key = policy.name() + ":" + (ip == null ? "unknown" : ip);

        // Evict all buckets if the map grows beyond the safety cap — this is a
        // blunt but effective defence against distributed credential-stuffing that
        // tries to exhaust the JVM heap by rotating source IPs.
        if (buckets.size() > MAX_BUCKETS) {
            log.warn("[rate-limit] bucket map exceeded {} entries — evicting all", MAX_BUCKETS);
            buckets.clear();
        }

        Bucket bucket = buckets.computeIfAbsent(key, k -> Bucket.builder().addLimit(policy.toBandwidth()).build());

        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);
        if (probe.isConsumed()) {
            response.setHeader("X-RateLimit-Limit", String.valueOf(policy.capacity()));
            response.setHeader("X-RateLimit-Remaining", String.valueOf(probe.getRemainingTokens()));
            chain.doFilter(request, response);
            return;
        }

        long retryAfterSeconds = Math.max(1, probe.getNanosToWaitForRefill() / 1_000_000_000L);
        log.info("[rate-limit] policy={} key={} blocked path={}", policy.name(), key, path);

        response.setStatus(429); // HTTP 429 Too Many Requests — not exposed as a constant in jakarta.servlet
        response.setContentType("application/json;charset=UTF-8");
        response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
        response.setHeader("X-RateLimit-Limit", String.valueOf(policy.capacity()));
        response.setHeader("X-RateLimit-Remaining", "0");
        response.getWriter().write(
            "{\"success\":false,\"error\":\"RATE_LIMIT\",\"retryAfterSeconds\":" + retryAfterSeconds + "}"
        );
    }

    private boolean isBypassed(String path) {
        if (path == null) return false;
        for (String prefix : BYPASS_PREFIXES) {
            if (path.startsWith(prefix)) return true;
        }
        return false;
    }

    private Policy resolvePolicy(String path) {
        if (path == null) return null;
        Policy exact = EXACT_AUTH_PATHS.get(path);
        if (exact != null) return exact;
        exact = EXACT_OTHER_PATHS.get(path);
        if (exact != null) return exact;
        for (Map.Entry<String, Policy> entry : PREFIX_PATHS) {
            if (path.startsWith(entry.getKey())) return entry.getValue();
        }
        return null;
    }

    /**
     * Visible for diagnostics + tests. Buckets self-clean as tokens refill, so
     * stale keys are cheap, but we cap unbounded growth here.
     */
    void clearBuckets() {
        buckets.clear();
    }
}
