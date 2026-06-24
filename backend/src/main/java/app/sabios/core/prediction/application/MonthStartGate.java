package app.sabios.core.prediction.application;

import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.Optional;

/**
 * "Has this month's predictions window closed yet?" predicate for the
 * {@code month_mvp} season prediction. Unlike the other season globals
 * (champion, pichichi, …) which all lock together when the competition's
 * opening match kicks off, each {@code month_mvp} pick targets a single month
 * ({@code "YYYY-MM"}) and locks independently at the kickoff of the FIRST
 * (earliest) match of that month in that competition — so a player keeps
 * editing future months while past/current months close one by one.
 *
 * <p>This scans the SAME match source as {@link PredictionStartGate} and uses
 * the same {@link LocalDateTime#now()} / {@code kickedOff} convention, so the
 * write-guard, the read view and the reveal endpoint all flip at exactly the
 * same instant — the kickoff of that month's first match. A month with no
 * fixtures (or a null/blank/invalid key) is never treated as locked.</p>
 *
 * <p>A match's month is derived from the {@code "YYYY-MM"} prefix of its
 * {@code kickoffAt}, matching how the frontend {@code seasonMonths()} derives
 * the month chips from the loaded matches.</p>
 */
@Component
public class MonthStartGate {

    private final MatchRepository matches;

    public MonthStartGate(MatchRepository matches) {
        this.matches = matches;
    }

    /**
     * True once the first (earliest) match of {@code monthKey} ("YYYY-MM") in
     * {@code competitionCode} has kicked off. A {@code month_mvp} pick is OPEN
     * (placeable/editable) while this is false and LOCKED == REVEALED once it is
     * true. Returns {@code false} for a null/blank/malformed key or a month with
     * no matches (fail open: nothing to lock against).
     */
    public boolean monthLocked(String competitionCode, String monthKey) {
        if (monthKey == null || monthKey.isBlank()) {
            return false;
        }
        Optional<LocalDateTime> first = firstKickoff(competitionCode, monthKey);
        if (first.isEmpty()) {
            return false;
        }
        return !LocalDateTime.now().isBefore(first.get());
    }

    /**
     * Earliest kickoff among the matches of {@code competitionCode} whose
     * kickoff month equals {@code monthKey}. Empty when the key is
     * null/blank/malformed or the month has no fixtures. This is the instant the
     * month locks/reveals and the datetime shown in the deadline label.
     */
    public Optional<LocalDateTime> firstKickoff(String competitionCode, String monthKey) {
        if (monthKey == null || monthKey.isBlank()) {
            return Optional.empty();
        }
        String key = monthKey.trim();
        return matches.all().stream()
            .filter(m -> competitionCode == null || competitionCode.equals(m.competitionCode()))
            .filter(m -> m.kickoffAt() != null && key.equals(monthOf(m.kickoffAt())))
            .map(Match::kickoffAt)
            .min(Comparator.naturalOrder());
    }

    /** The "YYYY-MM" prefix of a kickoff datetime. */
    private String monthOf(LocalDateTime kickoff) {
        return String.format("%04d-%02d", kickoff.getYear(), kickoff.getMonthValue());
    }
}
