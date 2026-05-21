package app.sabios.core.tournament.application.command.match;

import app.sabios.core.tournament.domain.command.match.PostponeMatch;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class PostponeMatchHandler implements CommandHandler<PostponeMatch> {

    private final MatchRepository repository;

    public PostponeMatchHandler(MatchRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(PostponeMatch command) {
        Match match = repository.find(command.id());
        match.postpone(command);
        repository.save(match);
        return null;
    }
}
