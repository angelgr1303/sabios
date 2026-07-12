package app.sabios.api.infrastructure.controller.v1.auth;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.core.infrastructure.security.Oauth0JwtClient;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.security.application.RefreshTokenService;
import app.sabios.core.security.domain.model.RefreshToken;
import app.sabios.core.user.application.command.user.LoginAttemptContext;
import app.sabios.core.user.application.query.UserView;
import app.sabios.core.user.domain.command.ConsumeEmailVerificationToken;
import app.sabios.core.user.domain.command.IssueEmailVerificationToken;
import app.sabios.core.user.domain.command.LoginUser;
import app.sabios.core.user.domain.command.LoginWithApple;
import app.sabios.core.user.domain.command.LoginWithGoogle;
import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.command.RequestPasswordReset;
import app.sabios.core.user.domain.command.ResetPassword;
import app.sabios.core.user.domain.exception.AccountTemporarilyLockedException;
import app.sabios.core.user.domain.exception.InvalidCredentialsException;
import app.sabios.core.user.domain.exception.InvalidRefreshTokenException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import app.sabios.shared.infrastructure.http.ClientIpResolver;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Auth endpoints. Public — no JWT required.
 *
 * <p>Each method follows the controller pattern: build a command from the
 * request DTO and dispatch it through the {@link CommandBus}. Token issuance
 * is done here (not in a handler) because JWT generation is an infrastructure
 * concern that shouldn't live in the {@code user/} domain.</p>
 *
 * <p>Audit / lockout / refresh-rotation are wired here so the domain handlers
 * remain pure.</p>
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    // A revoked refresh token re-sent within this window of its rotation is a
    // benign retry (FE single-flight race, two PWA instances, network retry, or
    // an iOS process kill before the rotated token was persisted), not theft.
    private static final Duration REUSE_GRACE = Duration.ofMinutes(2);

    private final CommandBus bus;
    private final UserRepository userRepository;
    private final Oauth0JwtClient jwtClient;
    private final Session session;
    private final RefreshTokenService refreshTokenService;
    private final AuditLog auditLog;

    public AuthController(
        CommandBus bus,
        UserRepository userRepository,
        Oauth0JwtClient jwtClient,
        Session session,
        RefreshTokenService refreshTokenService,
        AuditLog auditLog
    ) {
        this.bus = bus;
        this.userRepository = userRepository;
        this.jwtClient = jwtClient;
        this.session = session;
        this.refreshTokenService = refreshTokenService;
        this.auditLog = auditLog;
    }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest request, HttpServletRequest http) {
        Object userId = bus.handle(request.toCommand());
        User user = userRepository.find((String) userId);
        auditLog.recordAs(user.id(), AuditAction.REGISTER, "user:" + user.id(),
            "email=" + maskEmail(user.email()), http);
        return issueTokens(user);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        String ip = ClientIpResolver.resolve(http);
        LoginAttemptContext.setIp(ip);
        try {
            User user = (User) bus.handle(request.toCommand());
            auditLog.recordAs(user.id(), AuditAction.LOGIN_SUCCESS, "user:" + user.id(),
                "email=" + maskEmail(request.email()), http);
            return issueTokens(user);
        } catch (AccountTemporarilyLockedException ex) {
            auditLog.recordAs(null, AuditAction.LOGIN_LOCKED, null,
                "email=" + maskEmail(request.email()), http);
            throw ex;
        } catch (InvalidCredentialsException ex) {
            auditLog.recordAs(null, AuditAction.LOGIN_FAILURE, null,
                "email=" + maskEmail(request.email()), http);
            throw ex;
        } finally {
            LoginAttemptContext.clear();
        }
    }

    @PostMapping("/google")
    public AuthResponse googleLogin(@Valid @RequestBody GoogleLoginRequest request, HttpServletRequest http) {
        User user = (User) bus.handle(new LoginWithGoogle(request.idToken()));
        boolean isNew = user.createdAt() != null
            && user.createdAt().isAfter(LocalDateTime.now().minusSeconds(5));
        String action = isNew ? AuditAction.GOOGLE_REGISTER : AuditAction.GOOGLE_LOGIN;
        auditLog.recordAs(user.id(), action, "user:" + user.id(),
            "email=" + maskEmail(user.email()), http);
        return issueTokens(user);
    }

    /**
     * Sign in with Apple. El identityToken (JWT RS256) se valida contra el
     * JWKS de Apple; displayName solo llega en la primera autorizacion.
     */
    @PostMapping("/apple")
    public AuthResponse appleLogin(@Valid @RequestBody AppleLoginRequest request, HttpServletRequest http) {
        User user = (User) bus.handle(new LoginWithApple(request.identityToken(), request.displayName()));
        boolean isNew = user.createdAt() != null
            && user.createdAt().isAfter(LocalDateTime.now().minusSeconds(5));
        String action = isNew ? AuditAction.APPLE_REGISTER : AuditAction.APPLE_LOGIN;
        auditLog.recordAs(user.id(), action, "user:" + user.id(),
            "email=" + maskEmail(user.email()), http);
        return issueTokens(user);
    }

    /**
     * Refresh-token rotation.
     *
     * <p>Flow:</p>
     * <ol>
     *   <li>Decode + verify the JWT.</li>
     *   <li>Look the hash up in the {@code refresh_token} table:</li>
     *   <li>
     *     <ul>
     *       <li>If absent — legacy token (issued before rotation shipped).
     *           Accept once, issue a new rotated pair.</li>
     *       <li>If present + active — revoke it, issue a fresh rotated pair.</li>
     *       <li>If present + already revoked → token theft. Revoke every active
     *           refresh token for the user and log a security audit row.</li>
     *     </ul>
     *   </li>
     * </ol>
     */
    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request, HttpServletRequest http) {
        DecodedJWT decoded;
        try {
            decoded = jwtClient.verify(request.refreshToken());
        } catch (JWTVerificationException ex) {
            throw new InvalidRefreshTokenException();
        }
        String type = decoded.getClaim("type").asString();
        if (!"refresh".equals(type)) {
            throw new InvalidRefreshTokenException();
        }
        User user = userRepository.findBy(decoded.getSubject())
            .orElseThrow(InvalidRefreshTokenException::new);

        Optional<RefreshToken> maybe = refreshTokenService.findByRawToken(request.refreshToken());

        if (maybe.isPresent()) {
            RefreshToken stored = maybe.get();
            if (stored.isRevoked()) {
                LocalDateTime revokedAt = stored.revokedAt();
                boolean benignReuse = revokedAt != null
                    && revokedAt.isAfter(LocalDateTime.now().minus(REUSE_GRACE));
                if (benignReuse) {
                    // The just-rotated token was re-sent within the grace window:
                    // a near-simultaneous refresh (the FE single-flight race, two
                    // PWA instances, or a client/network retry). Tolerate it and
                    // issue a fresh pair rather than nuking every session — on iOS
                    // the app can be killed before it persists the rotated token.
                    auditLog.recordAs(user.id(), AuditAction.REFRESH_TOKEN_REUSE_DETECTED,
                        "user:" + user.id(), "lenient-reissue (within grace)", http);
                    return issueTokens(user);
                }
                // Re-use of a token rotated long ago. Treat as token theft —
                // revoke all active refresh tokens for the user so the attacker
                // (and the victim's legitimate session) are both forced to log
                // in again.
                int revoked = refreshTokenService.revokeAllForUser(user.id());
                auditLog.recordAs(user.id(), AuditAction.REFRESH_TOKEN_REUSE_DETECTED,
                    "user:" + user.id(), "revokedTokens=" + revoked, http);
                log.warn("[security] refresh-token reuse detected for user {} — revoked {} tokens",
                    user.id(), revoked);
                throw new InvalidRefreshTokenException();
            }
            refreshTokenService.rotate(stored);
        }
        // else: legacy / not-yet-tracked token — accept once, the new pair will
        // be persisted below.

        return issueTokens(user);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestBody(required = false) LogoutRequest body) {
        if (body == null || body.refreshToken() == null || body.refreshToken().isBlank()) {
            log.warn("[auth] Logout called without refresh token — cannot revoke server-side.");
            return;
        }
        Optional<RefreshToken> maybe = refreshTokenService.findByRawToken(body.refreshToken());
        maybe.ifPresent(token -> refreshTokenService.rotate(token));
    }

    /**
     * Initiates the password-reset flow. Always returns 200 with a generic
     * message so attackers can't enumerate which addresses are registered.
     */
    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request, HttpServletRequest http) {
        bus.handle(new RequestPasswordReset(request.email()));
        auditLog.recordAs(null, AuditAction.PASSWORD_RESET_REQUESTED, null,
            "email=" + maskEmail(request.email()), http);
        return Map.of(
            "success", true,
            "message", "Si tu email está registrado, recibirás un enlace en breve."
        );
    }

    /**
     * Consumes a password-reset token and sets a new password. Returns the
     * user id on success; the FE then redirects to /auth/login.
     */
    @PostMapping("/reset-password")
    public Map<String, Object> resetPassword(@Valid @RequestBody ResetPasswordRequest request, HttpServletRequest http) {
        Object userId = bus.handle(new ResetPassword(request.token(), request.newPassword()));
        auditLog.recordAs(userId == null ? null : userId.toString(),
            AuditAction.PASSWORD_RESET_COMPLETED,
            userId == null ? null : "user:" + userId,
            null, http);
        return Map.of("success", true);
    }

    /**
     * Consumes an email-verification token. Public — the caller is the magic
     * link in the email so there's no JWT.
     *
     * <p>POST (not GET) so email-client link scanners (Gmail/iOS Mail safe-
     * browsing pre-fetch, anti-phishing crawlers) can't accidentally consume
     * the single-use token by GET-ing the URL. The frontend page at
     * {@code /auth/verify-email} renders a manual button that POSTs here on
     * user click with the token in the request body (not a query param) so it
     * doesn't leak into proxy access logs.</p>
     */
    @PostMapping("/verify-email")
    public Map<String, Object> verifyEmail(@Valid @RequestBody VerifyEmailRequest body) {
        bus.handle(new ConsumeEmailVerificationToken(body.token()));
        return Map.of("success", true);
    }

    /**
     * Issues a fresh verification token + sends the email. Auth-only so we
     * don't allow open-relay-style spam through this endpoint.
     */
    @PostMapping("/resend-verification")
    public Map<String, Object> resendVerification(HttpServletRequest request) {
        SessionUser me = session.me(request);
        if (me == null) {
            throw new InvalidRefreshTokenException();
        }
        bus.handle(new IssueEmailVerificationToken(me.id()));
        return Map.of("success", true);
    }

    private AuthResponse issueTokens(User user) {
        String accessToken = jwtClient.issueAccessToken(user.id(), user.email(), user.roles());
        String refreshToken = jwtClient.issueRefreshToken(user.id());

        // Track the refresh token so we can rotate / revoke it.
        refreshTokenService.issue(user.id(), refreshToken, LocalDateTime.now(), jwtClient.refreshTtlDays());

        return new AuthResponse(accessToken, refreshToken, UserView.of(user));
    }

    /**
     * Mask an email for audit payloads: keep the first char and the domain.
     * {@code "alice@example.com"} → {@code "a***@example.com"}.
     */
    private static String maskEmail(String email) {
        if (email == null) return "null";
        int at = email.indexOf('@');
        if (at <= 0) return "***";
        char first = email.charAt(0);
        return first + "***" + email.substring(at);
    }

    // --- Request DTOs ----------------------------------------------------------

    public record RegisterRequest(
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(min = 8, max = 100) String password,
        @NotBlank @Size(max = 80) String displayName
    ) {
        public RegisterUser toCommand() {
            return new RegisterUser(UUID.randomUUID().toString(), email, password, displayName);
        }
    }

    public record LoginRequest(
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(max = 100) String password
    ) {
        public LoginUser toCommand() {
            return new LoginUser(email, password);
        }
    }

    public record AppleLoginRequest(@NotBlank String identityToken, String displayName) {
    }

    public record GoogleLoginRequest(@NotBlank String idToken) {
    }

    public record RefreshRequest(@NotBlank String refreshToken) {
    }

    public record LogoutRequest(String refreshToken) {
    }

    public record ForgotPasswordRequest(@NotBlank @Email @Size(max = 255) String email) {
    }

    public record ResetPasswordRequest(
        @NotBlank String token,
        @NotBlank @Size(min = 8, max = 100) String newPassword
    ) {
    }

    public record VerifyEmailRequest(@NotBlank String token) {
    }

    // --- Response DTOs ---------------------------------------------------------

    public record AuthResponse(String accessToken, String refreshToken, UserView user) {
    }
}
