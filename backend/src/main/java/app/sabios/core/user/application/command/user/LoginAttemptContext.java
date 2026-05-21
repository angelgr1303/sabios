package app.sabios.core.user.application.command.user;

/**
 * Thread-local pipe that carries the client IP from the auth controller down
 * into {@link LoginUserHandler}. We can't put the IP onto the {@code LoginUser}
 * command itself — that would leak an infrastructure concern (the
 * {@code HttpServletRequest}) into the domain command, which the skeleton
 * rules forbid.
 *
 * <p>Always {@link #clear()} in a {@code finally} block so a stale value can't
 * bleed into another request.</p>
 */
public final class LoginAttemptContext {

    private static final ThreadLocal<String> IP = new ThreadLocal<>();

    private LoginAttemptContext() {}

    public static void setIp(String ip) {
        IP.set(ip);
    }

    public static String currentIp() {
        return IP.get();
    }

    public static void clear() {
        IP.remove();
    }
}
