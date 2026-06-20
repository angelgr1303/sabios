package app.sabios.core.prediction.query;

import app.sabios.core.prediction.application.query.TramoWindowing;
import app.sabios.core.prediction.application.query.TramoWindowing.Tramo;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

class TramoWindowingTest {

    private static List<String> md(int n) {
        return IntStream.rangeClosed(1, n).mapToObj(i -> "MD" + i).collect(Collectors.toList());
    }

    @Test
    void splits_one_yields_a_single_full_season_window() {
        List<Tramo> tramos = TramoWindowing.partition(md(38), 1);

        assertThat(tramos).hasSize(1);
        assertThat(tramos.get(0).index()).isEqualTo(1);
        assertThat(tramos.get(0).matchdays()).hasSize(38);
        assertThat(tramos.get(0).matchdays().get(0)).isEqualTo("MD1");
        assertThat(tramos.get(0).matchdays().get(37)).isEqualTo("MD38");
    }

    @Test
    void even_split_38_into_four_distributes_remainder_to_first_tramos() {
        List<Tramo> tramos = TramoWindowing.partition(md(38), 4);

        // 38 / 4 = 9 r 2 → 10, 10, 9, 9 (remainder to the FIRST tramos).
        assertThat(tramos).hasSize(4);
        assertThat(tramos.get(0).matchdays()).hasSize(10);
        assertThat(tramos.get(1).matchdays()).hasSize(10);
        assertThat(tramos.get(2).matchdays()).hasSize(9);
        assertThat(tramos.get(3).matchdays()).hasSize(9);
    }

    @Test
    void tramos_are_contiguous_and_cover_every_matchday_exactly_once() {
        List<Tramo> tramos = TramoWindowing.partition(md(38), 3);

        List<String> reassembled = new ArrayList<>();
        for (Tramo t : tramos) {
            reassembled.addAll(t.matchdays());
        }
        assertThat(reassembled).isEqualTo(md(38));
        // 38 / 3 = 12 r 2 → 13, 13, 12.
        assertThat(tramos).extracting(t -> t.matchdays().size()).containsExactly(13, 13, 12);
    }

    @Test
    void matchdays_are_ordered_numerically_not_lexicographically() {
        // Deliberately shuffled and with MD2 vs MD10 to expose string sorting bugs.
        List<String> shuffled = List.of("MD10", "MD2", "MD1", "MD11", "MD3");
        List<Tramo> tramos = TramoWindowing.partition(shuffled, 1);

        assertThat(tramos.get(0).matchdays())
            .containsExactly("MD1", "MD2", "MD3", "MD10", "MD11");
    }

    @Test
    void splits_capped_to_matchday_count_never_produces_empty_tramos() {
        List<Tramo> tramos = TramoWindowing.partition(md(2), 4);

        assertThat(tramos).hasSize(2);
        assertThat(tramos).allSatisfy(t -> assertThat(t.matchdays()).isNotEmpty());
    }

    @Test
    void empty_or_null_matchdays_yield_no_tramos() {
        assertThat(TramoWindowing.partition(List.of(), 3)).isEmpty();
        assertThat(TramoWindowing.partition(null, 3)).isEmpty();
    }

    @Test
    void matchdaysForTramo_returns_the_window_for_a_given_index_and_empty_when_out_of_range() {
        assertThat(TramoWindowing.matchdaysForTramo(md(38), 4, 1))
            .hasSize(10).startsWith("MD1");
        assertThat(TramoWindowing.matchdaysForTramo(md(38), 4, 4))
            .hasSize(9).endsWith("MD38");
        assertThat(TramoWindowing.matchdaysForTramo(md(38), 4, 5)).isEmpty();
        assertThat(TramoWindowing.matchdaysForTramo(md(38), 4, 0)).isEmpty();
    }
}
