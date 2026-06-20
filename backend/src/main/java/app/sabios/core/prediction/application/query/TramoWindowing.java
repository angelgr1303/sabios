package app.sabios.core.prediction.application.query;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Pure helper that splits a competition's ordered jornadas (matchdays) into
 * {@code splits} contiguous tramos (mini-leagues), each carrying its own
 * winner + ranking. Used by the per-tramo leaderboard so a member who falls
 * behind early in the season still has a near-term goal.
 *
 * <p>Stateless and side-effect free so it is trivially unit-testable. The
 * windowing is purely arithmetic; it never touches the database.</p>
 *
 * <h3>How tramo ranges are computed</h3>
 * The {@code n} ordered matchdays are partitioned into {@code splits} contiguous
 * blocks as evenly as possible. When {@code n} is not divisible by {@code splits},
 * the remainder {@code r = n % splits} is distributed to the FIRST {@code r}
 * tramos (each gets one extra matchday), so earlier tramos are never shorter
 * than later ones. Example: 38 matchdays / 4 splits → 10, 10, 9, 9.
 *
 * <p>Defensive clamps mirror the aggregate: {@code splits < 1} is treated as 1,
 * and {@code splits} is never allowed to exceed the matchday count (so no empty
 * tramo is ever produced). With {@code splits = 1} the result is a single tramo
 * spanning every matchday — the full-season window.</p>
 */
public final class TramoWindowing {

    private TramoWindowing() {
    }

    /**
     * One tramo: a 1-based {@code index}, a human label, and the contiguous
     * ordered matchdays it covers (never empty).
     */
    public record Tramo(int index, String label, List<String> matchdays) {
    }

    /**
     * Orders the given matchday keys (numeric suffix aware, e.g. {@code "MD2"}
     * sorts before {@code "MD10"}) and partitions them into {@code splits}
     * contiguous tramos. Returns an empty list when there are no matchdays.
     */
    public static List<Tramo> partition(List<String> matchdays, int splits) {
        if (matchdays == null || matchdays.isEmpty()) {
            return List.of();
        }
        List<String> ordered = ordered(matchdays);

        int n = ordered.size();
        int count = Math.max(1, Math.min(splits, n));

        int base = n / count;          // minimum matchdays per tramo
        int remainder = n % count;     // first `remainder` tramos get one extra

        List<Tramo> out = new ArrayList<>(count);
        int start = 0;
        for (int i = 0; i < count; i++) {
            int size = base + (i < remainder ? 1 : 0);
            List<String> slice = new ArrayList<>(ordered.subList(start, start + size));
            out.add(new Tramo(i + 1, "Tramo " + (i + 1), slice));
            start += size;
        }
        return out;
    }

    /**
     * The matchdays of a single tramo (1-based {@code tramoIndex}) given the
     * competition's ordered matchdays and the league's split count. Empty when
     * the index is out of range — the caller treats that as "no data".
     */
    public static List<String> matchdaysForTramo(List<String> matchdays, int splits, int tramoIndex) {
        List<Tramo> tramos = partition(matchdays, splits);
        for (Tramo t : tramos) {
            if (t.index() == tramoIndex) {
                return t.matchdays();
            }
        }
        return List.of();
    }

    /**
     * The given matchday keys ordered the same way tramos partition them:
     * numeric-suffix aware ({@code "MD2"} before {@code "MD10"}) with a natural
     * string tie-break. Returns a new list; the input is never mutated. Empty in,
     * empty out. Exposed so the per-jornada leaderboard selector lists jornadas
     * in the exact order the season is played.
     */
    public static List<String> ordered(List<String> matchdays) {
        if (matchdays == null || matchdays.isEmpty()) {
            return List.of();
        }
        List<String> ordered = new ArrayList<>(matchdays);
        ordered.sort(Comparator.comparingInt(TramoWindowing::numericOrder)
            .thenComparing(Comparator.naturalOrder()));
        return ordered;
    }

    /**
     * Sort key extracted from a matchday label: the trailing run of digits
     * ({@code "MD10"} → 10). Labels with no digits sort first (key 0) and then
     * fall back to natural string order via the caller's secondary comparator.
     */
    private static int numericOrder(String matchday) {
        if (matchday == null) {
            return 0;
        }
        int end = matchday.length();
        int start = end;
        while (start > 0 && Character.isDigit(matchday.charAt(start - 1))) {
            start--;
        }
        if (start == end) {
            return 0;
        }
        try {
            return Integer.parseInt(matchday.substring(start));
        } catch (NumberFormatException ex) {
            return 0;
        }
    }
}
