package app.sabios.core.ingestion.infrastructure;

import app.sabios.core.ingestion.domain.FootballDataProvider;
import app.sabios.core.ingestion.domain.dto.FootballDataMatch;
import app.sabios.core.ingestion.domain.dto.FootballDataScorer;
import app.sabios.core.ingestion.domain.dto.FootballDataPlayer;
import app.sabios.core.ingestion.domain.dto.FootballDataTeam;
import app.sabios.core.ingestion.domain.dto.FootballDataTournament;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchStage;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.ClientHttpRequestFactorySettings;
import org.springframework.boot.web.client.ClientHttpRequestFactories;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * football-data.org v4 adapter.
 *
 * <p>The {@code X-Auth-Token} header is set per request — when blank the
 * adapter still issues calls (so the free public quota can be exercised) but
 * the scheduler / bootstrap will skip dispatching if no key is configured.
 *
 * <p>All upstream values are normalised to the domain vocabulary
 * ({@link MatchStatus}, {@link MatchStage}) before leaving this class so the
 * sync handlers never see provider-specific enums.
 */
@Component
public class FootballDataHttpClient implements FootballDataProvider {

    private static final Logger log = LoggerFactory.getLogger(FootballDataHttpClient.class);
    private static final String DEFAULT_BASE_URL = "https://api.football-data.org/v4";

    private final RestClient http;
    private final String apiKey;
    private final ObjectMapper mapper = new ObjectMapper();

    public FootballDataHttpClient(@Value("${app.football.base-url:" + DEFAULT_BASE_URL + "}") String baseUrl,
                                  @Value("${app.football.api-key:}") String apiKey) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        // Timeouts OBLIGATORIOS: sin ellos una conexión colgada a football-data
        // bloquea el ÚNICO hilo del scheduler para siempre y congela toda la
        // ingesta hasta reiniciar (incidente 2026-08-28: el poller murió a las
        // 06:22 y los partidos de la tarde nunca se sincronizaron). Con timeout,
        // una llamada lenta falla rápido y el siguiente tick sigue normal.
        ClientHttpRequestFactorySettings timeouts = ClientHttpRequestFactorySettings.DEFAULTS
            .withConnectTimeout(Duration.ofSeconds(10))
            .withReadTimeout(Duration.ofSeconds(20));
        this.http = RestClient.builder()
            .baseUrl(baseUrl)
            .requestFactory(ClientHttpRequestFactories.get(timeouts))
            .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
            .build();
    }

    @Override
    public FootballDataTournament fetchTournament(String code) {
        JsonNode root = get("/competitions/" + code);
        if (root == null || root.isMissingNode()) return null;

        JsonNode season = root.path("currentSeason");
        return new FootballDataTournament(
            root.path("id").isInt() ? root.path("id").asInt() : null,
            root.path("name").asText(null),
            parseDate(season.path("startDate").asText(null)),
            parseDate(season.path("endDate").asText(null)),
            season.path("currentMatchday").isInt() ? season.path("currentMatchday").asInt() : null
        );
    }

    @Override
    public List<FootballDataTeam> fetchTeams(String code) {
        JsonNode root = get("/competitions/" + code + "/teams");
        List<FootballDataTeam> out = new ArrayList<>();
        if (root == null) return out;

        JsonNode teams = root.path("teams");
        for (JsonNode t : teams) {
            List<FootballDataPlayer> squad = new ArrayList<>();
            JsonNode squadNode = t.path("squad");
            if (squadNode.isArray()) {
                for (JsonNode p : squadNode) {
                    squad.add(new FootballDataPlayer(
                        p.path("id").isInt() ? p.path("id").asInt() : null,
                        p.path("name").asText(null),
                        p.path("position").asText(null)
                    ));
                }
            }
            out.add(new FootballDataTeam(
                t.path("id").isInt() ? t.path("id").asInt() : null,
                t.path("tla").asText(null),
                t.path("name").asText(null),
                t.path("crest").asText(null),
                null, // group key is not exposed directly; ingestion may enrich later from standings
                squad
            ));
        }
        return out;
    }

    @Override
    public List<FootballDataMatch> fetchMatches(String code) {
        JsonNode root = get("/competitions/" + code + "/matches");
        List<FootballDataMatch> out = new ArrayList<>();
        if (root == null) return out;

        JsonNode matches = root.path("matches");
        for (JsonNode m : matches) {
            JsonNode home = m.path("homeTeam");
            JsonNode away = m.path("awayTeam");
            JsonNode score = m.path("score");
            JsonNode fullTime = score.path("fullTime");
            JsonNode regularTime = score.path("regularTime");
            String upstreamStage = m.path("stage").asText(null);

            out.add(new FootballDataMatch(
                m.path("id").isInt() ? m.path("id").asInt() : null,
                parseInstant(m.path("utcDate").asText(null)),
                mapStatus(m.path("status").asText(null)),
                mapStage(upstreamStage),
                deriveMatchday(upstreamStage, m.path("matchday")),
                home.path("id").isInt() ? home.path("id").asInt() : null,
                away.path("id").isInt() ? away.path("id").asInt() : null,
                fullTime.path("home").isInt() ? fullTime.path("home").asInt() : null,
                fullTime.path("away").isInt() ? fullTime.path("away").asInt() : null,
                extractGroupLetter(m.path("group").asText(null)),
                // score.regularTime only appears once a match went past 90' (extra
                // time / penalties); for everything else fall back to null and the
                // sync handler treats fullTime as the 90' result.
                regularTime.path("home").isInt() ? regularTime.path("home").asInt() : null,
                regularTime.path("away").isInt() ? regularTime.path("away").asInt() : null,
                mapDuration(score.path("duration").asText(null)),
                score.path("winner").asText(null),
                m.path("season").path("id").isInt() ? m.path("season").path("id").asInt() : null
            ));
        }
        return out;
    }

    @Override
    public List<FootballDataScorer> fetchScorers(String code) {
        JsonNode root = get("/competitions/" + code + "/scorers");
        List<FootballDataScorer> out = new ArrayList<>();
        if (root == null) return out;

        JsonNode scorers = root.path("scorers");
        for (JsonNode s : scorers) {
            JsonNode player = s.path("player");
            JsonNode team = s.path("team");
            out.add(new FootballDataScorer(
                player.path("id").isInt() ? player.path("id").asInt() : null,
                player.path("name").asText(null),
                team.path("id").isInt() ? team.path("id").asInt() : null,
                s.path("goals").isInt() ? s.path("goals").asInt() : 0,
                s.path("assists").isInt() ? s.path("assists").asInt() : 0,
                s.path("penalties").isInt() ? s.path("penalties").asInt() : 0
            ));
        }
        return out;
    }

    private JsonNode get(String path) {
        try {
            String body = http.get()
                .uri(path)
                .headers(headers -> {
                    if (!apiKey.isBlank()) {
                        headers.set("X-Auth-Token", apiKey);
                    }
                })
                .retrieve()
                .body(String.class);
            if (body == null) return null;
            return mapper.readTree(body);
        } catch (Exception e) {
            log.warn("football-data request failed: {} ({})", path, e.getMessage());
            return null;
        }
    }

    // --- Mapping helpers -------------------------------------------------------

    private static final Map<String, String> STATUS_MAP = Map.of(
        "SCHEDULED", MatchStatus.SCHEDULED,
        "TIMED",     MatchStatus.SCHEDULED,
        "IN_PLAY",   MatchStatus.LIVE,
        "PAUSED",    MatchStatus.LIVE,
        "FINISHED",  MatchStatus.FINISHED,
        "POSTPONED", MatchStatus.POSTPONED,
        "SUSPENDED", MatchStatus.POSTPONED,
        "CANCELLED", MatchStatus.CANCELLED,
        "AWARDED",   MatchStatus.FINISHED
    );

    private static final Map<String, String> STAGE_MAP = Map.of(
        "GROUP_STAGE",    MatchStage.GROUP,
        // Champions 24/25+: la fase liga es el equivalente funcional del grupo
        // (no eliminatoria), y el play-off de acceso a octavos es de facto la
        // ronda de dieciseisavos (16 equipos, ida y vuelta) — con stage KO el
        // tie-break de prórroga/penaltis queda disponible en esas eliminatorias.
        "LEAGUE_STAGE",   MatchStage.GROUP,
        "PLAYOFFS",       MatchStage.ROUND_OF_32,
        "LAST_32",        MatchStage.ROUND_OF_32,
        "LAST_16",        MatchStage.ROUND_OF_16,
        "QUARTER_FINALS", MatchStage.QUARTER,
        "SEMI_FINALS",    MatchStage.SEMI,
        "FINAL",          MatchStage.FINAL_STAGE
    );

    /**
     * Knockout matchday labels. football-data numbers knockout matchdays as plain
     * integers (continuing the group count), which would surface as "Jornada 4".
     * We instead key the matchday off the stage so the app groups & chips them by
     * round ({@code "R32"}, {@code "R16"}, {@code "QF"}, …), matching the frontend.
     */
    private static final Map<String, String> KNOCKOUT_MATCHDAY = Map.of(
        // Play-off de la Champions: misma chip/orden que los dieciseisavos, y
        // sin esto sus jornadas numéricas (1/2) colisionarían con MD1/MD2 de
        // la fase liga.
        "PLAYOFFS",       "R32",
        "LAST_32",        "R32",
        "LAST_16",        "R16",
        "QUARTER_FINALS", "QF",
        "SEMI_FINALS",    "SF",
        "THIRD_PLACE",    "3RD",
        "FINAL",          "FINAL"
    );

    static String mapStatus(String upstream) {
        if (upstream == null) return MatchStatus.SCHEDULED;
        return STATUS_MAP.getOrDefault(upstream, MatchStatus.SCHEDULED);
    }

    static String mapStage(String upstream) {
        if (upstream == null) return MatchStage.GROUP;
        return STAGE_MAP.getOrDefault(upstream, MatchStage.GROUP);
    }

    /**
     * Group-stage matchdays stay as {@code "MD<n>"}; knockout fixtures take a
     * round label derived from the stage so they don't collide with the numeric
     * group jornadas.
     */
    static String deriveMatchday(String upstreamStage, JsonNode matchdayNode) {
        String knockout = KNOCKOUT_MATCHDAY.get(upstreamStage);
        if (knockout != null) return knockout;
        return matchdayNode.isInt() ? "MD" + matchdayNode.asInt() : matchdayNode.asText(null);
    }

    private static final Map<String, String> DURATION_MAP = Map.of(
        "REGULAR",          Match.DURATION_REGULAR,
        "EXTRA_TIME",       Match.DURATION_EXTRA_TIME,
        "PENALTY_SHOOTOUT", Match.DURATION_PENALTY_SHOOTOUT
    );

    /** Normalises football-data's score.duration to the domain vocabulary; null when absent. */
    static String mapDuration(String upstream) {
        if (upstream == null || upstream.isBlank()) return null;
        return DURATION_MAP.get(upstream);
    }

    private static LocalDate parseDate(String value) {
        if (value == null || value.isBlank()) return null;
        return LocalDate.parse(value, DateTimeFormatter.ISO_LOCAL_DATE);
    }

    private static LocalDateTime parseInstant(String value) {
        if (value == null || value.isBlank()) return null;
        return LocalDateTime.ofInstant(java.time.Instant.parse(value), ZoneOffset.UTC);
    }

    /** Maps football-data's "GROUP_A".."GROUP_L" payload to a single-letter key. */
    private static String extractGroupLetter(String upstream) {
        if (upstream == null || upstream.isBlank()) return null;
        if (upstream.startsWith("GROUP_")) {
            String tail = upstream.substring("GROUP_".length());
            return tail.isBlank() ? null : tail.substring(0, 1).toUpperCase();
        }
        return upstream.length() == 1 ? upstream.toUpperCase() : null;
    }
}
