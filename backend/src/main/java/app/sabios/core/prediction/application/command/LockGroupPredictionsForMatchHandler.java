package app.sabios.core.prediction.application.command;

import app.sabios.core.prediction.application.LeagueReopenState;
import app.sabios.core.prediction.domain.command.LockGroupPredictionsForMatch;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.team.Team;
import app.sabios.core.tournament.domain.model.team.TeamRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.List;
import java.util.Optional;

/**
 * Locks the per-group bets ({@code group_winner} / {@code group_third}) for the
 * group the kicked-off match belongs to. The match's group is resolved from its
 * teams' {@code groupKey} (both teams in a group-stage fixture share a group).
 *
 * <p>Knockout matches carry no group → no-op. Idempotent: already-locked rows
 * are skipped, so re-firing on every match of a group is cheap.</p>
 */
@Component
public class LockGroupPredictionsForMatchHandler implements CommandHandler<LockGroupPredictionsForMatch> {

    private final PredictionRepository repository;
    private final MatchRepository matches;
    private final TeamRepository teams;
    private final Clock clock;
    private final LeagueReopenState reopenState;

    public LockGroupPredictionsForMatchHandler(
        PredictionRepository repository,
        MatchRepository matches,
        TeamRepository teams,
        Clock clock,
        LeagueReopenState reopenState
    ) {
        this.repository = repository;
        this.matches = matches;
        this.teams = teams;
        this.clock = clock;
        this.reopenState = reopenState;
    }

    @Override
    public Object handle(LockGroupPredictionsForMatch command) {
        Optional<Match> maybeMatch = matches.findBy(command.matchId());
        if (maybeMatch.isEmpty()) {
            return 0;
        }
        Match match = maybeMatch.get();
        if (match.stage() == null || !match.stage().isGroup()) {
            return 0; // Knockout — no group to lock.
        }

        String group = groupOf(match);
        if (group == null || group.isBlank()) {
            return 0;
        }

        int locked = 0;
        locked += lockGroupType(PredictionType.GROUP_WINNER, group);
        locked += lockGroupType(PredictionType.GROUP_THIRD, group);
        return locked;
    }

    /** Resolves the group letter from the match's home (or away) team. */
    private String groupOf(Match match) {
        String group = teams.findBy(match.homeTeamId()).map(Team::groupKey).orElse(null);
        if (group == null || group.isBlank()) {
            group = teams.findBy(match.awayTeamId()).map(Team::groupKey).orElse(null);
        }
        return group;
    }

    private int lockGroupType(String type, String group) {
        int newlyLocked = 0;
        List<Prediction> predictions = repository.findByType(type);
        for (Prediction prediction : predictions) {
            if (!group.equals(prediction.targetId()) || prediction.isLocked()) {
                continue;
            }
            // SAFETY: skip ONLY leagues whose owner has explicitly reopened the
            // groups scope — every other league still locks normally. With the
            // flag false (the default) this never skips, so behavior is
            // unchanged from before the reopen feature.
            if (reopenState.groupsReopened(prediction.leagueId())) {
                continue;
            }
            prediction.lock(clock);
            repository.save(prediction);
            newlyLocked++;
        }
        return newlyLocked;
    }
}
