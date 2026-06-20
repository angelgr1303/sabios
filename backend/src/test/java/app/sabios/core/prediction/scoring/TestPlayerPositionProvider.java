package app.sabios.core.prediction.scoring;

import app.sabios.core.prediction.application.scoring.PlayerPositionPort;
import org.springframework.beans.factory.ObjectProvider;

import java.util.Map;
import java.util.function.Function;

/**
 * Test helper {@link ObjectProvider} for the {@link PlayerPositionPort} bean.
 *
 * <ul>
 *   <li>{@link #absent()} — reports the bean as missing, so {@code ScoringService}
 *       fails closed to the MID bucket (stand-alone boot of the prediction
 *       context, where no player adapter is present).</li>
 *   <li>{@link #of(Map)} / {@link #of(Function)} — supplies a fake port mapping
 *       playerId → raw position string so the position-weighted goalscorer path
 *       can be exercised.</li>
 * </ul>
 */
public final class TestPlayerPositionProvider implements ObjectProvider<PlayerPositionPort> {

    private final PlayerPositionPort port;

    private TestPlayerPositionProvider(PlayerPositionPort port) {
        this.port = port;
    }

    /** Provider that reports the bean as absent (→ MID fallback). */
    public static ObjectProvider<PlayerPositionPort> absent() {
        return new TestPlayerPositionProvider(null);
    }

    /** Provider backed by a fixed playerId → position-string map. */
    public static ObjectProvider<PlayerPositionPort> of(Map<String, String> positionsById) {
        return new TestPlayerPositionProvider(playerId -> positionsById.get(playerId));
    }

    /** Provider backed by an arbitrary resolver (e.g. to simulate a throwing port). */
    public static ObjectProvider<PlayerPositionPort> of(Function<String, String> resolver) {
        return new TestPlayerPositionProvider(resolver::apply);
    }

    @Override public PlayerPositionPort getIfAvailable() { return port; }
    @Override public PlayerPositionPort getIfUnique() { return port; }

    @Override
    public PlayerPositionPort getObject() {
        if (port == null) throw new IllegalStateException("No PlayerPositionPort bean in tests");
        return port;
    }

    @Override
    public PlayerPositionPort getObject(Object... args) {
        return getObject();
    }
}
