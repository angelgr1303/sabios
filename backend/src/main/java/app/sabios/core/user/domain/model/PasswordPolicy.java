package app.sabios.core.user.domain.model;

import app.sabios.core.user.domain.exception.WeakPasswordException;

/**
 * Password complexity policy enforced at the application boundary
 * ({@code RegisterUserHandler}, {@code ResetPasswordHandler}).
 *
 * <p>Rules: at least 8 characters, at least one letter, at least one digit.</p>
 */
public final class PasswordPolicy {

    private PasswordPolicy() {}

    public static final int MIN_LENGTH = 8;

    public static boolean isStrong(String password) {
        if (password == null || password.length() < MIN_LENGTH) return false;
        boolean hasLetter = false;
        boolean hasDigit = false;
        for (int i = 0; i < password.length(); i++) {
            char c = password.charAt(i);
            if (Character.isLetter(c)) hasLetter = true;
            else if (Character.isDigit(c)) hasDigit = true;
            if (hasLetter && hasDigit) return true;
        }
        return false;
    }

    public static void requireStrong(String password) {
        if (!isStrong(password)) {
            throw new WeakPasswordException();
        }
    }
}
