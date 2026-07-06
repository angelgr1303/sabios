package app.sabios.core.admin.application.command;

import app.sabios.core.admin.domain.command.SaveTournamentAwards;
import app.sabios.core.tournament.domain.model.award.TournamentAward;
import app.sabios.core.tournament.domain.model.award.TournamentAwardRepository;
import app.sabios.core.tournament.domain.model.tournament.Tournament;
import app.sabios.core.tournament.domain.model.tournament.TournamentRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Upserts end-of-tournament awards for the current tournament. Creates the
 * row on first save, then updates fields on subsequent calls.
 */
@Component
public class SaveTournamentAwardsHandler implements CommandHandler<SaveTournamentAwards> {

    private final TournamentRepository tournamentRepository;
    private final TournamentAwardRepository awardRepository;

    public SaveTournamentAwardsHandler(TournamentRepository tournamentRepository,
                                       TournamentAwardRepository awardRepository) {
        this.tournamentRepository = tournamentRepository;
        this.awardRepository = awardRepository;
    }

    @Override
    public Object handle(SaveTournamentAwards command) {
        Tournament tournament = tournamentRepository.findCurrent()
            .orElseThrow(() -> new IllegalStateException("No current tournament found."));

        TournamentAward award = awardRepository.findBy(tournament.id())
            .orElseGet(() -> new TournamentAward(tournament.id()));

        award.update(
            command.mvpPlayerId(),
            command.silverBallPlayerId(),
            command.bestYoungPlayerId(),
            command.goldenGlovePlayerId(),
            command.thirdPlaceTeamId(),
            command.topScorerPlayerId(),
            command.topAssisterPlayerId(),
            command.topScorerTeamId()
        );

        awardRepository.save(award);
        return award.id();
    }
}
