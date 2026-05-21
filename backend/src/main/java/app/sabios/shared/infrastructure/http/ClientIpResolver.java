package app.sabios.shared.infrastructure.http;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Resolves the originating client IP, honouring {@code X-Forwarded-For} when
 * present (e.g. behind Nginx, Cloudflare). Falls back to
 * {@link HttpServletRequest#getRemoteAddr()}.
 *
 * <p>Trust assumption: the deployment terminates TLS at a reverse proxy that
 * sets {@code X-Forwarded-For} reliably. If you ever run the app exposed
 * directly to the public internet (rare), strip / overwrite this header at
 * the edge so attackers can't spoof it.</p>
 */
public final class ClientIpResolver {

    private ClientIpResolver() {}

    public static String resolve(HttpServletRequest request) {
        if (request == null) return null;
        String header = request.getHeader("X-Forwarded-For");
        if (header != null && !header.isBlank()) {
            // X-Forwarded-For: client, proxy1, proxy2 — first hop is the client.
            int comma = header.indexOf(',');
            String first = (comma >= 0 ? header.substring(0, comma) : header).trim();
            if (!first.isEmpty()) return first;
        }
        String real = request.getHeader("X-Real-IP");
        if (real != null && !real.isBlank()) return real.trim();
        return request.getRemoteAddr();
    }
}
