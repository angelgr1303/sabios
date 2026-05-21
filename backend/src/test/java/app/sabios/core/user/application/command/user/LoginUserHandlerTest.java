package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.LoginUser;
import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.exception.InvalidCredentialsException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LoginUserHandlerTest {

    @Mock
    private UserRepository repository;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private User existing;

    @BeforeEach
    void seed() {
        var register = new RegisterUser(
            "33333333-3333-3333-3333-333333333333",
            "person@example.com",
            "correct-password",
            "Person"
        );
        existing = new User(register, passwordEncoder.encode(register.password()));
    }

    @Test
    void returns_user_on_correct_credentials() {
        when(repository.findByEmail("person@example.com")).thenReturn(Optional.of(existing));

        var handler = new LoginUserHandler(repository, passwordEncoder);
        Object result = handler.handle(new LoginUser("person@example.com", "correct-password"));

        assertThat(result).isSameAs(existing);
    }

    @Test
    void throws_when_password_is_wrong() {
        when(repository.findByEmail("person@example.com")).thenReturn(Optional.of(existing));

        var handler = new LoginUserHandler(repository, passwordEncoder);

        assertThatThrownBy(() -> handler.handle(new LoginUser("person@example.com", "wrong-password")))
            .isInstanceOf(InvalidCredentialsException.class);
    }

    @Test
    void throws_when_email_is_unknown() {
        when(repository.findByEmail("ghost@example.com")).thenReturn(Optional.empty());

        var handler = new LoginUserHandler(repository, passwordEncoder);

        assertThatThrownBy(() -> handler.handle(new LoginUser("ghost@example.com", "whatever")))
            .isInstanceOf(InvalidCredentialsException.class);
    }
}
