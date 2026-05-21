package app.sabios.core.tournament.application.command.match;

import app.sabios.core.tournament.domain.command.match.FinishMatch;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class FinishMatchHandler implements CommandHandler<FinishMatch> {

    private final MatchRepository repository;

    public FinishMatchHandler(MatchRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(FinishMatch command) {
        Match match = repository.find(command.id());
        match.finish(command);
        repository.save(match);
        return null;
    }
}
