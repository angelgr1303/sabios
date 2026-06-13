package app.sabios.core.prediction.application.query;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Human-readable catalog of scoring rule keys → Spanish label + description.
 *
 * <p>Kept in code (not a DB table) because labels are display copy, not
 * configuration. The {@code points} value, on the other hand, lives in
 * {@code scoring_rule} and can be overridden per-league for Platinum.</p>
 */
public final class ScoringRuleCatalog {

    private static final Map<String, String[]> CATALOG = new LinkedHashMap<>();
    static {
        CATALOG.put("match_exact_score",
            new String[] { "Resultado exacto", "Acertar el marcador exacto de un partido." });
        CATALOG.put("match_winner_only",
            new String[] { "Ganador correcto", "Acertar el equipo ganador sin acertar el marcador." });
        CATALOG.put("match_draw_only",
            new String[] { "Empate correcto", "Acertar que un partido acabará en empate sin acertar el marcador." });
        CATALOG.put("group_winner_1st_correct",
            new String[] { "Primero de grupo", "Acertar quién queda primero de un grupo." });
        CATALOG.put("group_winner_2nd_correct",
            new String[] { "Segundo de grupo", "Acertar quién queda segundo de un grupo." });
        CATALOG.put("group_winner_3rd_correct",
            new String[] { "Tercero de grupo (PRO)", "PRO/PLATINUM — acertar quién queda tercero de un grupo." });
        CATALOG.put("group_winner_both_correct",
            new String[] { "Pleno de grupo (bonus)", "Bonus extra si aciertas primero Y segundo del mismo grupo." });
        CATALOG.put("tournament_winner",
            new String[] { "Campeón del Mundial", "Acertar el equipo campeón del Mundial 2026." });
        CATALOG.put("top_scorer",
            new String[] { "Bota de Oro (Pichichi)", "Acertar el máximo goleador del torneo." });
        CATALOG.put("mvp",
            new String[] { "MVP del torneo 👑", "PRO/PLATINUM — acertar el Balón de Oro del Mundial." });
        CATALOG.put("golden_glove",
            new String[] { "Guante de Oro 👑", "PRO/PLATINUM — acertar el mejor portero del torneo." });
        CATALOG.put("best_young_player",
            new String[] { "Mejor jugador joven 👑", "PRO — acertar el ganador del Premio al Mejor Jugador Joven de la FIFA." });
        CATALOG.put("top_assister",
            new String[] { "Máximo asistente 👑", "PRO/PLATINUM — acertar quién dará más asistencias." });
        CATALOG.put("match_mvp",
            new String[] { "MVP del partido 👑", "PLATINUM — acertar el mejor jugador de cada eliminatoria." });
        CATALOG.put("joker_multiplier",
            new String[] { "Multiplicador Joker 👑", "Multiplicador aplicado al comodín joker. Ej: ×2 = el doble de puntos." });
        CATALOG.put("final_matchup_match",
            new String[] { "Finalistas del Mundial", "Acertar las dos selecciones que disputarán la final (sin importar el orden)." });
        CATALOG.put("top_scorer_team_match",
            new String[] { "Selección del Pichichi", "Acertar la selección a la que pertenece el máximo goleador del torneo." });
        CATALOG.put("semifinalist_correct",
            new String[] { "Semifinalista (PRO)", "PRO/PLATINUM — puntos por cada acierto en las 4 semifinalistas (máx. 16)." });
        CATALOG.put("third_place_match",
            new String[] { "Tercer puesto 👑", "PLATINUM — acertar qué selección gana el partido por el tercer puesto." });
        CATALOG.put("silver_ball",
            new String[] { "Balón de Plata 👑", "PLATINUM — acertar el segundo mejor jugador del torneo." });
        CATALOG.put("match_cards_correct",
            new String[] { "Tarjetas del partido 👑", "PLATINUM — acertar el rango de tarjetas de un partido (<3, 3-5, >5)." });
        CATALOG.put("match_mvp_correct",
            new String[] { "MOTM del partido 👑", "PLATINUM — acertar el hombre del partido." });
        CATALOG.put("match_scorer_correct",
            new String[] { "Goleador del partido 👑", "PLATINUM — puntos por cada gol que marque el jugador elegido." });
        CATALOG.put("final_score_exact",
            new String[] { "Resultado exacto de la final 👑", "PLATINUM — acertar el marcador exacto de la gran final." });
        // --- Club competition (LaLiga / Champions) season globals ---
        CATALOG.put("league_winner",
            new String[] { "Ganador de la liga", "Acertar el equipo campeón de la liga." });
        CATALOG.put("league_runner_up",
            new String[] { "Segundo (PRO)", "PRO/PLATINUM — acertar el subcampeón de la liga." });
        CATALOG.put("league_third",
            new String[] { "Tercero (PRO)", "PRO/PLATINUM — acertar el tercer clasificado de la liga." });
        CATALOG.put("league_europa_per_team",
            new String[] { "Europa League (PRO)", "PRO/PLATINUM — puntos por cada equipo acertado de los clasificados a Europa League." });
        CATALOG.put("league_conference_per_team",
            new String[] { "Conference League (PRO)", "PRO/PLATINUM — puntos por acertar el clasificado a Conference League." });
        CATALOG.put("league_relegation_per_team",
            new String[] { "Descenso (PRO)", "PRO/PLATINUM — puntos por cada equipo acertado de los 3 que descienden." });
        CATALOG.put("league_table_per_position",
            new String[] { "Clasificación completa 👑", "PLATINUM — puntos por cada posición exacta de la clasificación final." });
    }

    private ScoringRuleCatalog() {}

    public static String labelFor(String key) {
        String[] entry = CATALOG.get(key);
        return entry != null ? entry[0] : key;
    }

    public static String descriptionFor(String key) {
        String[] entry = CATALOG.get(key);
        return entry != null ? entry[1] : "";
    }

    public static Map<String, String[]> all() {
        return CATALOG;
    }
}
