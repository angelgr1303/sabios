package app.sabios.api.infrastructure.controller.v1.auth;

import app.sabios.core.infrastructure.security.Oauth0JwtClient;
import app.sabios.core.user.application.query.UserView;
import app.sabios.core.user.domain.command.LoginUser;
import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.exception.InvalidRefreshTokenException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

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

    public AuthController(CommandBus bus, UserRepository userRepository, Oauth0JwtClient jwtClient) {
        this.bus = bus;
        this.userRepository = userRepository;
        this.jwtClient = jwtClient;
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

    // --- Response DTOs ---------------------------------------------------------

    public record AuthResponse(String accessToken, String refreshToken, UserView user) {
    }
}
