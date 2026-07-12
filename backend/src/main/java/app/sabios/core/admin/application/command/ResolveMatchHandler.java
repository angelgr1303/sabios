package app.sabios.core.admin.application.command;

import app.sabios.core.admin.domain.command.ResolveMatch;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Resolves a finished match by attaching admin-provided post-match data
 * (total cards and/or MOTM player). Delegates to {@link Match#resolve}.
 */
@Component
public class ResolveMatchHandler implements CommandHandler<ResolveMatch> {

    private final MatchRepository matchRepository;

    public ResolveMatchHandler(MatchRepository matchRepository) {
        this.matchRepository = matchRepository;
    }

    @Override
    public Object handle(ResolveMatch command) {
        Match match = matchRepository.find(command.matchId());
        match.resolve(command.totalCards(), command.motmPlayerId(),
            command.scorerPlayerIds(), command.assisterPlayerIds(), command.duration());
        matchRepository.save(match);
        return match.id();
    }
}
