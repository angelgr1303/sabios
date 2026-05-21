package app.sabios.shared.ddd;

/**
 * Handles exactly one command type.
 *
 * Implementations are Spring beans ({@code @Component} or {@code @Service}) that
 * are auto-registered with the {@link SyncBus} on startup.
 *
 * Rules:
 * <ul>
 *   <li>Follow load → mutate → save pattern.</li>
 *   <li>Never call {@code bus.handle(otherCommand)} — use domain events for chaining.</li>
 *   <li>Business logic belongs in aggregates, not here.</li>
 * </ul>
 *
 * @param <T> the concrete command type
 */
public interface CommandHandler<T extends Command> {
    Object handle(T command);
}
