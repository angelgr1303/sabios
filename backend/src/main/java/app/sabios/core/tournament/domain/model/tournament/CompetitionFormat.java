package app.sabios.core.tournament.domain.model.tournament;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object describing the structural shape of a competition, which drives
 * which prediction types are offered and how predictions lock.
 *
 * <ul>
 *   <li>{@code wc_groups_ko} — World Cup: group stage (A–L) then knockout.
 *       Per-match / per-group / tournament-wide locking. The legacy default.</li>
 *   <li>{@code league} — round-robin league (e.g. LaLiga, 38 jornadas, no groups).
 *       Fantasy-style: predictions lock at the start of the matchday/jornada.</li>
 *   <li>{@code league_ko} — league phase then knockout (e.g. Champions new format).
 *       Same matchday lock as {@code league}.</li>
 * </ul>
 *
 * <p>Mirrors {@link TournamentStage}: {@code @Embeddable} + String constants, never
 * a Java enum (skeleton golden rule).</p>
 */
@Embeddable
@Access(AccessType.FIELD)
public class CompetitionFormat {

    public static final String WC_GROUPS_KO = "wc_groups_ko";
    public static final String LEAGUE       = "league";
    public static final String LEAGUE_KO    = "league_ko";

    private static final List<String> VALUES =
        List.of(WC_GROUPS_KO, LEAGUE, LEAGUE_KO);

    @Column(name = "format", length = 20, nullable = false,
        columnDefinition = "varchar(20) default 'wc_groups_ko'")
    private String value;

    protected CompetitionFormat() {
        // Hibernate requires a no-arg ctor.
    }

    private CompetitionFormat(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid CompetitionFormat: " + value);
        }
        this.value = value;
    }

    public static CompetitionFormat wcGroupsKo() { return new CompetitionFormat(WC_GROUPS_KO); }
    public static CompetitionFormat league()     { return new CompetitionFormat(LEAGUE); }
    public static CompetitionFormat leagueKo()   { return new CompetitionFormat(LEAGUE_KO); }

    public static CompetitionFormat of(String value) { return new CompetitionFormat(value); }

    /**
     * Derives the format from an upstream competition code. WC (and any unknown
     * code) maps to the legacy {@code wc_groups_ko} so behaviour never changes by
     * accident. PD (LaLiga) → {@code league}; CL (Champions) → {@code league_ko}.
     */
    public static CompetitionFormat forCompetitionCode(String competitionCode) {
        if (competitionCode == null) return wcGroupsKo();
        return switch (competitionCode.toUpperCase()) {
            case "PD" -> league();
            case "CL" -> leagueKo();
            default   -> wcGroupsKo();
        };
    }

    /** True only for the World Cup shape: has a group stage with group predictions. */
    public boolean hasGroupStage() { return WC_GROUPS_KO.equals(value); }

    /** True when predictions lock at the start of the matchday (fantasy-style) — PD/CL. */
    public boolean locksPerMatchday() { return LEAGUE.equals(value) || LEAGUE_KO.equals(value); }

    public boolean isWcGroupsKo() { return WC_GROUPS_KO.equals(value); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof CompetitionFormat other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
