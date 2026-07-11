package app.sabios.core.user.application.command.user;

import app.sabios.core.security.domain.model.LoginAttempt;
import app.sabios.core.security.domain.model.LoginAttemptRepository;
import app.sabios.core.user.domain.command.LoginUser;
import app.sabios.core.user.domain.command.RegisterUser;
import app.sabios.core.user.domain.exception.AccountTemporarilyLockedException;
import app.sabios.core.user.domain.exception.InvalidCredentialsException;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LoginUserHandlerTest {

    @Mock
    private UserRepository repository;

    @Mock
    private LoginAttemptRepository attemptRepository;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private User existing;
    private LoginUserHandler handler;

    @BeforeEach
    void seed() {
        var register = new RegisterUser(
            "33333333-3333-3333-3333-333333333333",
            "person@example.com",
            "correct-password",
            "Person"
        );
        existing = new User(register, passwordEncoder.encode(register.password()));
        existing.markEmailVerified();
        handler = new LoginUserHandler(repository, passwordEncoder, attemptRepository, 5, 15);
    }

    @AfterEach
    void cleanup() {
        LoginAttemptContext.clear();
    }

    @Test
    void returns_user_on_correct_credentials_and_records_success() {
        when(attemptRepository.countRecentFailedByEmail(anyString(), any(LocalDateTime.class))).thenReturn(0L);
        when(repository.findByEmail("person@example.com")).thenReturn(Optional.of(existing));

        Object result = handler.handle(new LoginUser("person@example.com", "correct-password"));

        assertThat(result).isSameAs(existing);
        verify(attemptRepository).save(any(LoginAttempt.class));
    }

    @Test
    void throws_when_password_is_wrong_and_records_failure() {
        when(attemptRepository.countRecentFailedByEmail(anyString(), any(LocalDateTime.class))).thenReturn(0L);
        when(repository.findByEmail("person@example.com")).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> handler.handle(new LoginUser("person@example.com", "wrong-password")))
            .isInstanceOf(InvalidCredentialsException.class);
        verify(attemptRepository).save(any(LoginAttempt.class));
    }

    @Test
    void throws_when_email_is_unknown_and_records_failure() {
        when(attemptRepository.countRecentFailedByEmail(anyString(), any(LocalDateTime.class))).thenReturn(0L);
        when(repository.findByEmail("ghost@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> handler.handle(new LoginUser("ghost@example.com", "whatever")))
            .isInstanceOf(InvalidCredentialsException.class);
        verify(attemptRepository).save(any(LoginAttempt.class));
    }

    @Test
    void locks_when_threshold_exceeded() {
        when(attemptRepository.countRecentFailedByEmail(anyString(), any(LocalDateTime.class))).thenReturn(5L);

        assertThatThrownBy(() -> handler.handle(new LoginUser("person@example.com", "anything")))
            .isInstanceOf(AccountTemporarilyLockedException.class);
    }
}
