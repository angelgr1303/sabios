package app.sabios.core.tournament.application.command.match;

import app.sabios.core.tournament.domain.command.match.ScheduleMatch;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class ScheduleMatchHandler implements CommandHandler<ScheduleMatch> {

    private final MatchRepository repository;

    public ScheduleMatchHandler(MatchRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(ScheduleMatch command) {
        Match match = new Match(command);
        repository.save(match);
        return null;
    }
}
