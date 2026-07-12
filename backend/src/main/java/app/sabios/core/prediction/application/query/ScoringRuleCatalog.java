package app.sabios.core.prediction.application.query;

import app.sabios.core.tournament.domain.model.tournament.CompetitionFormat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Human-readable catalog of scoring rule keys → Spanish label + description,
 * SPLIT BY COMPETITION so the editable rules list shows only what actually
 * awards points in that competition:
 *
 * <ul>
 *   <li>{@link #WC} — World Cup ({@code wc_groups_ko}): groups, knockout, WC globals.</li>
 *   <li>{@link #CLUB} — club competitions (LaLiga / Champions, {@code league}/{@code league_ko}):
 *       per-match (incl. the goalscorer-by-position points), the joker, and the
 *       season-table globals. Champions shares this set (no separate list yet).</li>
 * </ul>
 *
 * <p>{@link #forFormat(String)} returns the right ordered set for a league's
 * competition format. {@link #all()} keeps the union for validation + the public
 * (WC-marketing) endpoint. Labels are display copy kept in code; the {@code points}
 * value lives in {@code scoring_rule} and is overridable per-league for Platinum.</p>
 */
public final class ScoringRuleCatalog {

    /** World Cup ordered set (unchanged historical copy). */
    private static final Map<String, String[]> WC = new LinkedHashMap<>();
    /** Club competition (LaLiga / Champions) ordered set. */
    private static final Map<String, String[]> CLUB = new LinkedHashMap<>();
    /** Champions League ordered set: the club rules MINUS the LaLiga-only props
     *  (Europa / Conference / relegation / third / coach / month MVP) PLUS the
     *  knockout-final globals (semis / MVP of the season / exact final score).
     *  Populated after CLUB below so it can reuse its shared rows. */
    private static final Map<String, String[]> CHAMPIONS = new LinkedHashMap<>();
    /** Union for validation / public endpoint (WC labels win for shared keys). */
    private static final Map<String, String[]> CATALOG = new LinkedHashMap<>();

    static {
        // --- World Cup ------------------------------------------------------
        WC.put("match_exact_score",
            new String[] { "Resultado exacto", "Acertar el marcador exacto de un partido." });
        WC.put("match_winner_only",
            new String[] { "Ganador correcto", "Acertar el equipo ganador sin acertar el marcador." });
        WC.put("match_draw_only",
            new String[] { "Empate correcto", "Acertar que un partido acabará en empate sin acertar el marcador." });
        WC.put("group_winner_1st_correct",
            new String[] { "Primero de grupo", "Acertar quién queda primero de un grupo." });
        WC.put("group_winner_2nd_correct",
            new String[] { "Segundo de grupo", "Acertar quién queda segundo de un grupo." });
        WC.put("group_winner_3rd_correct",
            new String[] { "Tercero de grupo (PRO)", "PRO/PLATINUM — acertar quién queda tercero de un grupo." });
        WC.put("group_winner_both_correct",
            new String[] { "Pleno de grupo (bonus)", "Bonus extra si aciertas primero Y segundo del mismo grupo." });
        WC.put("tournament_winner",
            new String[] { "Campeón del Mundial", "Acertar el equipo campeón del Mundial 2026." });
        WC.put("top_scorer",
            new String[] { "Bota de Oro (Pichichi)", "Acertar el máximo goleador del torneo." });
        WC.put("mvp",
            new String[] { "MVP del torneo 👑", "PRO/PLATINUM — acertar el Balón de Oro del Mundial." });
        WC.put("golden_glove",
            new String[] { "Guante de Oro 👑", "PRO/PLATINUM — acertar el mejor portero del torneo." });
        WC.put("best_young_player",
            new String[] { "Mejor jugador joven 👑", "PRO — acertar el ganador del Premio al Mejor Jugador Joven de la FIFA." });
        WC.put("top_assister",
            new String[] { "Máximo asistente 👑", "PRO/PLATINUM — acertar quién dará más asistencias." });
        WC.put("match_mvp",
            new String[] { "MVP del partido 👑", "PLATINUM — acertar el mejor jugador de cada eliminatoria." });
        WC.put("joker_multiplier",
            new String[] { "Multiplicador Joker 👑", "Multiplicador aplicado al comodín joker. Ej: ×2 = el doble de puntos." });
        WC.put("final_matchup_match",
            new String[] { "Finalistas del Mundial", "Acertar las dos selecciones que disputarán la final (sin importar el orden)." });
        WC.put("top_scorer_team_match",
            new String[] { "Selección del Pichichi", "Acertar la selección a la que pertenece el máximo goleador del torneo." });
        WC.put("semifinalist_correct",
            new String[] { "Semifinalista (PRO)", "PRO/PLATINUM — puntos por cada acierto en las 4 semifinalistas (máx. 16)." });
        WC.put("third_place_match",
            new String[] { "Tercer puesto 👑", "PLATINUM — acertar qué selección gana el partido por el tercer puesto." });
        WC.put("silver_ball",
            new String[] { "Balón de Plata 👑", "PLATINUM — acertar el segundo mejor jugador del torneo." });
        WC.put("match_cards_correct",
            new String[] { "Tarjetas del partido 👑", "PLATINUM — acertar el rango de tarjetas de un partido (<3, 3-5, >5)." });
        WC.put("match_mvp_correct",
            new String[] { "MOTM del partido 👑", "PLATINUM — acertar el hombre del partido." });
        WC.put("match_scorer_correct",
            new String[] { "Goleador del partido 👑", "PLATINUM — puntos por cada gol que marque el jugador elegido." });
        WC.put("match_assister_correct",
            new String[] { "Asistente del partido 👑", "PLATINUM — puntos por cada asistencia que dé el jugador elegido." });
        WC.put("final_score_exact",
            new String[] { "Resultado exacto de la final 👑", "PLATINUM — acertar el marcador exacto de la gran final." });

        // --- Club competition (LaLiga / Champions) --------------------------
        // Per-match
        CLUB.put("match_exact_score",
            new String[] { "Resultado exacto", "Acertar el marcador exacto de un partido." });
        CLUB.put("match_winner_only",
            new String[] { "Ganador correcto", "Acertar el equipo ganador sin acertar el marcador." });
        CLUB.put("match_draw_only",
            new String[] { "Empate correcto", "Acertar el empate sin acertar el marcador." });
        CLUB.put("match_cards_correct",
            new String[] { "Tarjetas del partido (PLATINUM)", "PLATINUM — acertar el rango de tarjetas (<3, 3-5, >5)." });
        CLUB.put("match_mvp_correct",
            new String[] { "MVP del partido (PLATINUM)", "PLATINUM — acertar el mejor jugador del partido." });
        CLUB.put("match_scorer_gk",
            new String[] { "Goleador: portero (PLATINUM)", "PLATINUM — si tu goleador elegido es portero y marca (lo más difícil → más puntos)." });
        CLUB.put("match_scorer_def",
            new String[] { "Goleador: defensa (PLATINUM)", "PLATINUM — si tu goleador elegido es defensa y marca." });
        CLUB.put("match_scorer_mid",
            new String[] { "Goleador: centrocampista (PLATINUM)", "PLATINUM — si tu goleador elegido es centrocampista y marca." });
        CLUB.put("match_scorer_fwd",
            new String[] { "Goleador: delantero (PLATINUM)", "PLATINUM — si tu goleador elegido es delantero y marca." });
        CLUB.put("match_assister_correct",
            new String[] { "Asistente del partido (PLATINUM)", "PLATINUM — puntos por cada asistencia que dé el jugador elegido." });
        CLUB.put("joker_multiplier",
            new String[] { "Multiplicador Joker", "Multiplicador aplicado al comodín joker. Ej: ×2 = el doble de puntos." });
        // Season-table globals
        CLUB.put("league_winner",
            new String[] { "Ganador de la liga", "Acertar el equipo campeón de la liga." });
        CLUB.put("league_runner_up",
            new String[] { "Segundo", "Acertar el subcampeón de la liga." });
        CLUB.put("top_scorer",
            new String[] { "Pichichi", "Acertar el máximo goleador de la liga." });
        CLUB.put("golden_glove",
            new String[] { "Zamora (PRO)", "PRO — acertar el portero menos goleado de la liga." });
        CLUB.put("league_third",
            new String[] { "Tercero (PRO)", "PRO — acertar el tercer clasificado de la liga." });
        CLUB.put("league_europa_per_team",
            new String[] { "Europa League (PRO)", "PRO — puntos por cada equipo acertado de los clasificados a Europa League." });
        CLUB.put("league_relegation_per_team",
            new String[] { "Descenso (PRO)", "PRO — puntos por cada equipo acertado de los 3 que descienden." });
        CLUB.put("top_assister",
            new String[] { "Máximo asistente (PRO)", "PRO — acertar el líder en asistencias de la liga." });
        CLUB.put("league_conference_per_team",
            new String[] { "Conference League (PLATINUM)", "PLATINUM — acertar el clasificado a Conference League." });
        CLUB.put("coach_sacked",
            new String[] { "Primer destituido (PLATINUM)", "PLATINUM — acertar el primer entrenador cesado de la liga." });
        CLUB.put("month_mvp",
            new String[] { "MVP del mes (PLATINUM)", "PLATINUM — puntos por cada mes en el que aciertes el mejor jugador." });
        CLUB.put("league_table_per_position",
            new String[] { "Clasificación completa (PLATINUM)", "PLATINUM — puntos por cada posición exacta de la clasificación final." });

        // --- Champions League (knockout-shaped club competition) ------------
        // Shared per-match + per-jornada rules + joker.
        for (String k : List.of(
            "match_exact_score", "match_winner_only", "match_draw_only",
            "match_cards_correct", "match_mvp_correct",
            "match_scorer_gk", "match_scorer_def", "match_scorer_mid", "match_scorer_fwd",
            "match_assister_correct",
            "joker_multiplier")) {
            CHAMPIONS.put(k, CLUB.get(k));
        }
        // Season globals the Champions set keeps from the club base.
        CHAMPIONS.put("league_winner",
            new String[] { "Campeón de la Champions", "Acertar el equipo que gana la Champions League." });
        CHAMPIONS.put("league_runner_up",
            new String[] { "Finalista", "Acertar el subcampeón (el equipo que pierde la final)." });
        CHAMPIONS.put("top_scorer", CLUB.get("top_scorer"));
        CHAMPIONS.put("golden_glove",
            new String[] { "Mejor portero (PRO)", "PRO/PLATINUM — acertar el mejor portero de la competición." });
        CHAMPIONS.put("semifinalist_correct",
            new String[] { "Semifinalista (PRO)", "PRO/PLATINUM — puntos por cada acierto en los 4 semifinalistas (máx. 16)." });
        CHAMPIONS.put("mvp",
            new String[] { "Mejor jugador de la temporada 👑", "PRO/PLATINUM — acertar el UEFA Player of the Season." });
        CHAMPIONS.put("top_assister", CLUB.get("top_assister"));
        CHAMPIONS.put("league_table_per_position", CLUB.get("league_table_per_position"));
        CHAMPIONS.put("final_score_exact",
            new String[] { "Resultado exacto de la final 👑", "PLATINUM — acertar el marcador exacto de la final." });

        // Desempate de eliminatorias — presente en los formatos CON knockouts
        // (WC y Champions); LaLiga no los lista en su editor de reglas.
        String[] etw = { "Ganador en la prórroga (PRO)", "PRO/PLATINUM — en empates de eliminatoria, acertar quién gana en la prórroga." };
        String[] pw  = { "Ganador en los penaltis 👑", "PLATINUM — en empates de eliminatoria, acertar quién gana la tanda de penaltis." };
        String[] pr  = { "Consolación de penaltis 👑", "PLATINUM — acertaste que habría penaltis aunque fallaste el ganador." };
        WC.put("match_extra_time_winner", etw);
        WC.put("match_penalty_winner", pw);
        WC.put("match_penalty_reached", pr);
        CHAMPIONS.put("match_extra_time_winner", etw);
        CHAMPIONS.put("match_penalty_winner", pw);
        CHAMPIONS.put("match_penalty_reached", pr);

        // Union: WC labels win for shared keys; club-exclusive keys are added.
        CATALOG.putAll(WC);
        CLUB.forEach(CATALOG::putIfAbsent);
        CHAMPIONS.forEach(CATALOG::putIfAbsent);
        CATALOG.put("match_extra_time_winner",
            new String[] { "Ganador en la prórroga", "PRO/PLATINUM — en empates de eliminatoria, acertar qué selección gana en la prórroga." });
        CATALOG.put("match_penalty_winner",
            new String[] { "Ganador en los penaltis 👑", "PLATINUM — en empates de eliminatoria, acertar qué selección gana la tanda de penaltis." });
        CATALOG.put("match_penalty_reached",
            new String[] { "Se llega a los penaltis 👑", "PLATINUM — consolación por acertar que la eliminatoria se decide en los penaltis, aunque falles quién gana la tanda." });
    }

    private ScoringRuleCatalog() {}

    /** Ordered rules for a league's competition format (defaults to club for non-WC). */
    public static Map<String, String[]> forFormat(String formatValue) {
        if (CompetitionFormat.WC_GROUPS_KO.equals(formatValue)) {
            return WC;
        }
        if (CompetitionFormat.LEAGUE_KO.equals(formatValue)) {
            // Champions: club rules minus LaLiga-only props, plus the final globals.
            return CHAMPIONS;
        }
        // league (LaLiga) and any other club format share the base club set.
        return CLUB;
    }

    public static String labelFor(String key) {
        String[] entry = CATALOG.get(key);
        return entry != null ? entry[0] : key;
    }

    public static String descriptionFor(String key) {
        String[] entry = CATALOG.get(key);
        return entry != null ? entry[1] : "";
    }

    /** Union of every known rule key (validation + public WC-marketing endpoint). */
    public static Map<String, String[]> all() {
        return CATALOG;
    }
}
