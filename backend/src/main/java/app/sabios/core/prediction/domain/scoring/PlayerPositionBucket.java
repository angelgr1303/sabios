package app.sabios.core.prediction.domain.scoring;

import app.sabios.core.prediction.application.scoring.ScoringService;

/**
 * Single source of truth that maps a football-data player {@code position}
 * string to a goalscorer scoring bucket. A rarer scorer (goalkeeper, then
 * defender) is worth more than a common one (forward), because a GK/DEF goal is
 * surprising.
 *
 * <p><strong>Canonical mapping (case-insensitive substring match)</strong> — the
 * frontend mirrors this exact mapping, so keep them in lock-step:
 * <ul>
 *   <li>{@link #GK}  ← contains {@code "goalkeeper"} or {@code "keeper"}</li>
 *   <li>{@link #DEF} ← contains {@code "back"} or {@code "defen"}
 *       (Defence / Defender / Defensa / Centre-Back / Full-Back…)</li>
 *   <li>{@link #MID} ← contains {@code "midfield"} or {@code "medio"}</li>
 *   <li>{@link #FWD} ← contains {@code "offence"}, {@code "forward"},
 *       {@code "winger"}, {@code "striker"}, {@code "attack"} or {@code "delanter"}</li>
 *   <li>default / unknown / null → {@link #MID} (graceful fallback — a correct
 *       pick is never worth 0 or thrown away)</li>
 * </ul>
 *
 * <p>Order matters: GK is checked before DEF (a "goalkeeper" never contains
 * "back"/"defen", but the explicit ordering documents intent and guards future
 * provider strings).
 */
public final class PlayerPositionBucket {

    public static final PlayerPositionBucket GK =
        new PlayerPositionBucket("GK", ScoringService.K_MATCH_SCORER_GK);
    public static final PlayerPositionBucket DEF =
        new PlayerPositionBucket("DEF", ScoringService.K_MATCH_SCORER_DEF);
    public static final PlayerPositionBucket MID =
        new PlayerPositionBucket("MID", ScoringService.K_MATCH_SCORER_MID);
    public static final PlayerPositionBucket FWD =
        new PlayerPositionBucket("FWD", ScoringService.K_MATCH_SCORER_FWD);

    private final String code;
    private final String ruleKey;

    private PlayerPositionBucket(String code, String ruleKey) {
        this.code = code;
        this.ruleKey = ruleKey;
    }

    /** Short bucket code (GK / DEF / MID / FWD) — handy for logs/tests. */
    public String code() {
        return code;
    }

    /** The {@code scoring_rule} key whose points this bucket awards. */
    public String ruleKey() {
        return ruleKey;
    }

    /**
     * Resolves a raw provider {@code position} string into a scoring bucket.
     * Case-insensitive; {@code null}/blank/unrecognised falls back to {@link #MID}
     * so a correct goalscorer pick is never scored as 0.
     */
    public static PlayerPositionBucket of(String position) {
        if (position == null) {
            return MID;
        }
        String p = position.toLowerCase(java.util.Locale.ROOT).trim();
        if (p.isEmpty()) {
            return MID;
        }
        if (p.contains("goalkeeper") || p.contains("keeper")) {
            return GK;
        }
        if (p.contains("back") || p.contains("defen")) {
            return DEF;
        }
        if (p.contains("midfield") || p.contains("medio")) {
            return MID;
        }
        if (p.contains("offence") || p.contains("forward") || p.contains("winger")
            || p.contains("striker") || p.contains("attack") || p.contains("delanter")) {
            return FWD;
        }
        return MID;
    }
}
