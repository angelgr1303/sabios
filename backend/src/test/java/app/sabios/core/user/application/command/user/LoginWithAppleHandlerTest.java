package app.sabios.core.user.application.command.user;

import app.sabios.core.infrastructure.security.AppleIdTokenVerifier;
import app.sabios.core.infrastructure.security.AppleIdTokenVerifier.AppleClaims;
import app.sabios.core.user.domain.command.LoginWithApple;
import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.exception.AppleEmailUnavailableException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LoginWithAppleHandlerTest {

    private static final String APPLE_SUB = "001234.abcdef1234567890.1234";

    @Mock
    private UserRepository repository;

    @Mock
    private AppleIdTokenVerifier verifier;

    private LoginWithAppleHandler handler;

    @BeforeEach
    void setUp() {
        handler = new LoginWithAppleHandler(repository, verifier);
    }

    @Test
    void known_apple_account_logs_in_even_without_email_claim() {
        // Apple solo manda el email en la PRIMERA autorización; las siguientes
        // deben resolver por el `sub`.
        User existing = User.fromApple("u1", "person@privaterelay.appleid.com", "Person", APPLE_SUB);
        when(verifier.verify("token")).thenReturn(new AppleClaims(APPLE_SUB, null, false));
        when(repository.findByAppleId(APPLE_SUB)).thenReturn(Optional.of(existing));

        Object result = handler.handle(new LoginWithApple("token", null));

        assertThat(result).isSameAs(existing);
    }

    @Test
    void existing_email_user_gets_apple_linked() {
        var register = new RegisterUser("u2", "person@example.com", "secret-password", "Person");
        User existing = new User(register, new BCryptPasswordEncoder().encode("secret-password"));
        when(verifier.verify("token")).thenReturn(new AppleClaims(APPLE_SUB, "person@example.com", true));
        when(repository.findByAppleId(APPLE_SUB)).thenReturn(Optional.empty());
        when(repository.findByEmail("person@example.com")).thenReturn(Optional.of(existing));

        User result = (User) handler.handle(new LoginWithApple("token", null));

        assertThat(result.appleId()).isEqualTo(APPLE_SUB);
        assertThat(result.emailVerified()).isTrue();
        verify(repository).save(existing);
    }

    @Test
    void unknown_user_with_email_creates_verified_apple_account() {
        when(verifier.verify("token")).thenReturn(new AppleClaims(APPLE_SUB, "new@privaterelay.appleid.com", true));
        when(repository.findByAppleId(APPLE_SUB)).thenReturn(Optional.empty());
        when(repository.findByEmail("new@privaterelay.appleid.com")).thenReturn(Optional.empty());

        User result = (User) handler.handle(new LoginWithApple("token", "Nuevo Sabio"));

        assertThat(result.appleId()).isEqualTo(APPLE_SUB);
        assertThat(result.email()).isEqualTo("new@privaterelay.appleid.com");
        assertThat(result.displayName()).isEqualTo("Nuevo Sabio");
        assertThat(result.emailVerified()).isTrue();
        assertThat(result.authProvider()).isEqualTo("apple");
        verify(repository).save(any(User.class));
    }

    @Test
    void unknown_user_without_display_name_falls_back_to_email_local_part() {
        when(verifier.verify("token")).thenReturn(new AppleClaims(APPLE_SUB, "sabio@example.com", true));
        when(repository.findByAppleId(APPLE_SUB)).thenReturn(Optional.empty());
        when(repository.findByEmail("sabio@example.com")).thenReturn(Optional.empty());

        User result = (User) handler.handle(new LoginWithApple("token", "  "));

        assertThat(result.displayName()).isEqualTo("sabio");
    }

    @Test
    void unknown_user_without_email_cannot_create_an_account() {
        when(verifier.verify("token")).thenReturn(new AppleClaims(APPLE_SUB, null, false));
        when(repository.findByAppleId(APPLE_SUB)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> handler.handle(new LoginWithApple("token", null)))
            .isInstanceOf(AppleEmailUnavailableException.class);
    }
}
