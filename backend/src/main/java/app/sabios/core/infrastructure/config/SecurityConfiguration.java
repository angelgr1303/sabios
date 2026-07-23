package app.sabios.core.infrastructure.config;

import app.sabios.core.infrastructure.security.HttpAuthorizationFilter;
import app.sabios.core.infrastructure.security.RateLimitFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.DelegatingRequestMatcherHeaderWriter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.security.web.header.writers.StaticHeadersWriter;
import org.springframework.security.web.header.writers.XXssProtectionHeaderWriter;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.NegatedRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * Stateless JWT security.
 *
 * <p>Role-based enforcement is done via URL patterns (not method-level
 * {@code @PreAuthorize}) to match the consistent {@code /api/v1/{role}/...}
 * structure used by the frontend {@code RouteGenerator}. The admin-panel
 * agent enabled {@link EnableMethodSecurity} for finer-grained checks on
 * admin endpoints — keep it.</p>
 *
 * <p>Hardened by the security-agent:</p>
 * <ul>
 *   <li>CORS allowlist (no wildcards) driven by {@code app.cors.allowed-origins}.</li>
 *   <li>OWASP security headers: HSTS, X-Content-Type-Options, X-Frame-Options=DENY,
 *       Referrer-Policy, Permissions-Policy, and a strict CSP.</li>
 *   <li>{@link RateLimitFilter} runs before the auth filter.</li>
 * </ul>
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfiguration {

    private static final String CSP =
        "default-src 'self'; "
        + "script-src 'self' https://accounts.google.com https://pagead2.googlesyndication.com; "
        + "style-src 'self' 'unsafe-inline' https://accounts.google.com; "
        + "img-src 'self' data: https://crests.football-data.org https:; "
        + "connect-src 'self' https://api.sabiosporra.com https://*.stripe.com https://accounts.google.com https://oauth2.googleapis.com; "
        + "font-src 'self' data:; "
        + "frame-src https://*.stripe.com https://accounts.google.com; "
        + "object-src 'none'; "
        + "base-uri 'self'; "
        + "form-action 'self'";

    private static final String PERMISSIONS_POLICY =
        "camera=(), microphone=(), geolocation=(), payment=()";

    private final HttpAuthorizationFilter httpAuthorizationFilter;
    private final RateLimitFilter rateLimitFilter;
    private final String allowedOriginsCsv;

    public SecurityConfiguration(
        HttpAuthorizationFilter httpAuthorizationFilter,
        RateLimitFilter rateLimitFilter,
        @Value("${app.cors.allowed-origins:http://localhost:4200,http://localhost:8100,https://sabiosporra.com,https://www.sabiosporra.com,capacitor://localhost,ionic://localhost}") String allowedOriginsCsv
    ) {
        this.httpAuthorizationFilter = httpAuthorizationFilter;
        this.rateLimitFilter = rateLimitFilter;
        this.allowedOriginsCsv = allowedOriginsCsv;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(c -> c.configurationSource(corsConfigurationSource()))
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(headers -> headers
                .contentTypeOptions(opts -> {})
                .frameOptions(opts -> opts.deny())
                .referrerPolicy(rp -> rp.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                .httpStrictTransportSecurity(hsts -> hsts
                    .includeSubDomains(true)
                    .maxAgeInSeconds(31536000L)
                )
                .xssProtection(xss -> xss.headerValue(XXssProtectionHeaderWriter.HeaderValue.DISABLED))
                .addHeaderWriter(new StaticHeadersWriter("Content-Security-Policy", CSP))
                .addHeaderWriter(new StaticHeadersWriter("Permissions-Policy", PERMISSIONS_POLICY))
                // Cross-origin isolation for any future SharedArrayBuffer / WebWorker usage.
                // EXCEPT /uploads: avatars and league crests are embedded as <img> by the
                // native app, whose capacitor://localhost origin is a different "site" —
                // with same-site WebKit fetches the bytes and then refuses to render them.
                .addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(
                    new AntPathRequestMatcher("/uploads/**"),
                    new StaticHeadersWriter("Cross-Origin-Resource-Policy", "cross-origin")))
                .addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(
                    new NegatedRequestMatcher(new AntPathRequestMatcher("/uploads/**")),
                    new StaticHeadersWriter("Cross-Origin-Resource-Policy", "same-site")))
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/v1/webhook/**").permitAll()
                .requestMatchers("/api/v1/auth/**").permitAll()
                .requestMatchers("/api/v1/public/**").permitAll()
                .requestMatchers("/uploads/**").permitAll()
                .requestMatchers("/actuator/health").permitAll()
                .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/v1/user/**").hasAnyRole("USER", "ADMIN")
                .anyRequest().authenticated()
            )
            .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(httpAuthorizationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();

        List<String> origins = Arrays.stream(allowedOriginsCsv.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toList();
        // Exact origins only — no `*`. Wildcard subdomains are intentionally NOT
        // supported here; production traffic goes through specific hostnames.
        config.setAllowedOrigins(origins);

        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of(
            HttpHeaders.AUTHORIZATION,
            HttpHeaders.CONTENT_TYPE,
            "X-Requested-With",
            // Avatar + league-crest uploads add this header to bypass the SW cache.
            // It makes the request non-simple, so it must be on the CORS preflight
            // allowlist or WebKit rejects the upload with "Load failed".
            "ngsw-bypass"
        ));
        config.setExposedHeaders(List.of(
            "Retry-After",
            "X-RateLimit-Limit",
            "X-RateLimit-Remaining"
        ));
        // We auth via Authorization header (Bearer JWT) — no cookies, so credentials are off.
        config.setAllowCredentials(false);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
