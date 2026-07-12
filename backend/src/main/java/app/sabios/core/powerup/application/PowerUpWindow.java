package app.sabios.core.powerup.application;

import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.PredictionStartGate;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Shared "is the power-up window open?" logic + the matchday-scoping needed for
 * the sabotage cap. Sabotage and repick operate on match-level predictions and
 * are only allowed AFTER the jornada/match has started (the picks are locked,
 * which is the whole point — you flip a locked pick during the live window) and
 * BEFORE the prediction is scored.
 *
 * <p>The lock rule mirrors {@code UserPredictionsController.matchLocked(...)}:
 * club competitions (PD/CL) lock the whole jornada once its first fixture kicks
 * off; the World Cup locks each match at its own kickoff.</p>
 */
@Component
public class PowerUpWindow {

    private final LeagueCompetition leagueCompetition;
    private final PredictionStartGate startGate;
    private final MatchRepository matches;
    private final PredictionRepository predictions;

    public PowerUpWindow(LeagueCompetition leagueCompetition,
                         PredictionStartGate startGate,
                         MatchRepository matches,
                         PredictionRepository predictions) {
        this.leagueCompetition = leagueCompetition;
        this.startGate = startGate;
        this.matches = matches;
        this.predictions = predictions;
    }

    /**
     * True once the match underlying {@code prediction} has started for the
     * league's competition (per-matchday for PD/CL, per-match for WC).
     */
    public boolean matchStarted(String leagueId, Prediction prediction) {
        Match match = matches.findBy(prediction.targetId()).orElse(null);
        if (match == null) {
            return false;
        }
        if (leagueCompetition.locksPerMatchday(leagueId)) {
            return startGate.matchdayStarted(leagueCompetition.competitionCode(leagueId), match.matchday(), match.seasonId());
        }
        return match.kickoffAt() != null && !match.kickoffAt().isAfter(LocalDateTime.now());
    }

    /**
     * True once the prediction's OWN match has kicked off. This is the hard
     * deadline for every coin action (sabotage / repick): you may change a pick
     * only BEFORE its match starts — once the match is underway it's frozen,
     * even with coins (independent of the earlier jornada-level free-edit lock).
     */
    public boolean matchKickedOff(Prediction prediction) {
        Match match = matches.findBy(prediction.targetId()).orElse(null);
        return matchKickedOff(match);
    }

    /** True once {@code match} has kicked off. Null/unscheduled match → false. */
    public boolean matchKickedOff(Match match) {
        return match != null
            && match.kickoffAt() != null
            && !match.kickoffAt().isAfter(LocalDateTime.now());
    }

    /**
     * True once the jornada that {@code match} belongs to is LOCKED for the
     * league's competition — i.e. free placement has already closed. For PD/CL
     * (locks-per-matchday) this is the jornada's first kickoff; for the World Cup
     * it falls back to the match's own kickoff (no jornada concept).
     */
    public boolean jornadaLocked(String leagueId, Match match) {
        if (match == null) {
            return false;
        }
        if (leagueCompetition.locksPerMatchday(leagueId)) {
            return startGate.matchdayStarted(leagueCompetition.competitionCode(leagueId), match.matchday(), match.seasonId());
        }
        return matchKickedOff(match);
    }

    /**
     * All prediction ids in {@code leagueId} that belong to the same matchday as
     * {@code prediction}'s match — used to scope the per-actor-per-matchday
     * sabotage cap. For the World Cup (no matchday) it falls back to the single
     * match's predictions so the cap still counts something sane.
     */
    public List<String> matchdayTargetPredictionIds(String leagueId, Prediction prediction) {
        Match match = matches.findBy(prediction.targetId()).orElse(null);
        if (match == null) {
            return List.of(prediction.id());
        }
        String matchday = match.matchday();
        List<String> matchIds;
        if (matchday == null || matchday.isBlank()) {
            matchIds = List.of(match.id());
        } else {
            matchIds = matches.findByMatchday(matchday).stream()
                .filter(m -> m.competitionCode().equals(match.competitionCode()))
                .map(Match::id)
                .toList();
        }
        // Prediction ids of every match-level pick in this league for those matches.
        return matchIds.stream()
            .flatMap(mid -> predictions.findByMatchIdAcrossLeagues(mid).stream())
            .filter(p -> leagueId.equals(p.leagueId()))
            .map(Prediction::id)
            .toList();
    }
}
