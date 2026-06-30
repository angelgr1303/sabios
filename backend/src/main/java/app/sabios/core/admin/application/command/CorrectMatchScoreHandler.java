package app.sabios.core.admin.application.command;

import app.sabios.core.admin.domain.command.CorrectMatchScore;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Sets or corrects the final score of a finished match. Delegates to
 * {@link Match#correctScore}, which re-emits {@code MatchFinished} so the full
 * finish pipeline (scoring + leaderboard snapshot + notifications) re-runs.
 */
@Component
public class CorrectMatchScoreHandler implements CommandHandler<CorrectMatchScore> {

    private final MatchRepository matchRepository;

    public CorrectMatchScoreHandler(MatchRepository matchRepository) {
        this.matchRepository = matchRepository;
    }

    @Override
    public Object handle(CorrectMatchScore command) {
        Match match = matchRepository.find(command.matchId());
        match.correctScore(command.homeGoals(), command.awayGoals(), command.winnerTeamId(), command.duration());
        matchRepository.save(match);
        return match.id();
    }
}
