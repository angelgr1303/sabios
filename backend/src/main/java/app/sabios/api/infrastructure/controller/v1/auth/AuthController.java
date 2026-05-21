package app.sabios.api.infrastructure.controller.v1.auth;

import app.sabios.core.infrastructure.security.Oauth0JwtClient;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.user.application.query.UserView;
import app.sabios.core.user.domain.command.ConsumeEmailVerificationToken;
import app.sabios.core.user.domain.command.IssueEmailVerificationToken;
import app.sabios.core.user.domain.command.LoginUser;
import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.command.RequestPasswordReset;
import app.sabios.core.user.domain.command.ResetPassword;
import app.sabios.core.user.domain.exception.InvalidRefreshTokenException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

/**
 * Auth endpoints. Public — no JWT required.
 *
 * <p>Each method follows the controller pattern: build a command from the
 * request DTO and dispatch it through the {@link CommandBus}. Token issuance is
 * done here (not in a handler) because JWT generation is an infrastructure
 * concern that shouldn't live in the {@code user/} domain.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final CommandBus bus;
    private final UserRepository userRepository;
    private final Oauth0JwtClient jwtClient;
    private final Session session;

    public AuthController(CommandBus bus, UserRepository userRepository, Oauth0JwtClient jwtClient, Session session) {
        this.bus = bus;
        this.userRepository = userRepository;
        this.jwtClient = jwtClient;
        this.session = session;
    }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        Object userId = bus.handle(request.toCommand());
        User user = userRepository.find((String) userId);
        return issueTokens(user);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        User user = (User) bus.handle(request.toCommand());
        return issueTokens(user);
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request) {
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
        return issueTokens(user);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout() {
        // Stateless JWT — nothing to invalidate server-side. Clients should drop their tokens.
    }

    /**
     * Initiates the password-reset flow. Always returns 200 with a generic
     * message so attackers can't enumerate which addresses are registered.
     */
    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        bus.handle(new RequestPasswordReset(request.email()));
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
    public Map<String, Object> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        bus.handle(new ResetPassword(request.token(), request.newPassword()));
        return Map.of("success", true);
    }

    /**
     * Consumes an email-verification token. Public — the caller is the magic
     * link in the email so there's no JWT.
     */
    @GetMapping("/verify-email")
    public Map<String, Object> verifyEmail(@RequestParam("token") String token) {
        bus.handle(new ConsumeEmailVerificationToken(token));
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
        return new AuthResponse(accessToken, refreshToken, UserView.of(user));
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

    public record RefreshRequest(@NotBlank String refreshToken) {
    }

    public record ForgotPasswordRequest(@NotBlank @Email @Size(max = 255) String email) {
    }

    public record ResetPasswordRequest(
        @NotBlank String token,
        @NotBlank @Size(min = 8, max = 100) String newPassword
    ) {
    }

    // --- Response DTOs ---------------------------------------------------------

    public record AuthResponse(String accessToken, String refreshToken, UserView user) {
    }
}
