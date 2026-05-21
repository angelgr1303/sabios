package app.sabios.core.tournament.application.command.match;

import app.sabios.core.tournament.domain.command.match.UpdateMatchScore;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.tournament.domain.model.match.MatchStatus;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class UpdateMatchScoreHandler implements CommandHandler<UpdateMatchScore> {

    private final MatchRepository repository;

    public UpdateMatchScoreHandler(MatchRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(UpdateMatchScore command) {
        Match match = repository.find(command.id());
        boolean transitioningToLive = command.status() != null
            && MatchStatus.LIVE.equals(command.status())
            && !match.status().isLive();
        if (transitioningToLive) {
            match.kickOff(command);
        } else {
            match.updateScore(command);
        }
        repository.save(match);
        return null;
    }
}
