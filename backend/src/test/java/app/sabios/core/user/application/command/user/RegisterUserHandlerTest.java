package app.sabios.core.user.application.command.user;

import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.exception.EmailAlreadyRegisteredException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RegisterUserHandlerTest {

    @Mock
    private UserRepository repository;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @Test
    void registers_new_user_and_saves_with_hashed_password() {
        var command = new RegisterUser(
            "11111111-1111-1111-1111-111111111111",
            "Player@Example.COM",
            "s3cret-password",
            "Player One"
        );
        when(repository.existsByEmail("player@example.com")).thenReturn(false);

        var handler = new RegisterUserHandler(repository, passwordEncoder);
        Object result = handler.handle(command);

        assertThat(result).isEqualTo(command.id());

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(repository).save(captor.capture());

        User saved = captor.getValue();
        assertThat(saved.id()).isEqualTo(command.id());
        assertThat(saved.email()).isEqualTo("player@example.com");
        assertThat(saved.displayName()).isEqualTo("Player One");
        assertThat(saved.avatarUrl()).isNull();
        assertThat(saved.roles()).containsExactly("ROLE_USER");
        // Hash must not be the raw password and must verify back.
        assertThat(saved.passwordHash()).isNotEqualTo("s3cret-password");
        assertThat(passwordEncoder.matches("s3cret-password", saved.passwordHash())).isTrue();
    }

    @Test
    void rejects_duplicate_email() {
        var command = new RegisterUser(
            "22222222-2222-2222-2222-222222222222",
            "taken@example.com",
            "password-1234",
            "Anyone"
        );
        when(repository.existsByEmail("taken@example.com")).thenReturn(true);

        var handler = new RegisterUserHandler(repository, passwordEncoder);

        assertThatThrownBy(() -> handler.handle(command))
            .isInstanceOf(EmailAlreadyRegisteredException.class);
    }
}
