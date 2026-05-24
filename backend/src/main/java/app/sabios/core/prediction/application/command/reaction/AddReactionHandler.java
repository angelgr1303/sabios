package app.sabios.core.prediction.application.command.reaction;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.prediction.domain.command.reaction.AddReaction;
import app.sabios.core.prediction.domain.event.reaction.ReactionAdded;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.reaction.Reaction;
import app.sabios.core.prediction.domain.model.reaction.ReactionRepository;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.shared.ddd.CommandHandler;
import app.sabios.shared.ddd.DomainEventPublisher;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Handles adding or updating a reaction.
 *
 * <p>Validates:
 * <ul>
 *   <li>User is a member of the league.</li>
 *   <li>The match (target) has kicked off (status live or finished).</li>
 *   <li>User is NOT the prediction owner (cannot react to own prediction).</li>
 * </ul>
 *
 * <p>If the user already has a reaction on this prediction, the emoji is updated.
 */
@Component
public class AddReactionHandler implements CommandHandler<AddReaction> {

    private final ReactionRepository reactionRepository;
    private final PredictionRepository predictionRepository;
    private final MembershipRepository membershipRepository;
    private final MatchRepository matchRepository;
    private final LeagueRepository leagueRepository;

    public AddReactionHandler(
        ReactionRepository reactionRepository,
        PredictionRepository predictionRepository,
        MembershipRepository membershipRepository,
        MatchRepository matchRepository,
        LeagueRepository leagueRepository
    ) {
        this.reactionRepository = reactionRepository;
        this.predictionRepository = predictionRepository;
        this.membershipRepository = membershipRepository;
        this.matchRepository = matchRepository;
        this.leagueRepository = leagueRepository;
    }

    @Override
    public Object handle(AddReaction command) {
        // 1. Verify user is a member of the league.
        membershipRepository.findByLeagueAndUser(command.leagueId(), command.userId())
            .orElseThrow(() -> new IllegalStateException("User is not a member of this league."));

        // 2. Reactions are PLATINUM-only.
        League league = leagueRepository.find(command.leagueId());
        if (!league.tier().isPlatinum()) {
            throw new IllegalStateException("Reactions are only available for PLATINUM leagues.");
        }

        // 3. Load the prediction.
        Prediction prediction = predictionRepository.find(command.predictionId());

        // 4. Cannot react to your own prediction.
        if (prediction.userId().equals(command.userId())) {
            throw new IllegalStateException("Cannot react to your own prediction.");
        }

        // 5. Match must have kicked off (live or finished).
        String targetId = prediction.targetId();
        if (targetId != null) {
            Match match = matchRepository.findBy(targetId).orElse(null);
            if (match != null) {
                boolean kicked = match.kickoffAt() != null && !match.kickoffAt().isAfter(LocalDateTime.now());
                if (!kicked) {
                    throw new IllegalStateException("Cannot react before match kicks off.");
                }
            }
        }

        // 6. Upsert: if already reacted, update emoji; otherwise create new.
        var existing = reactionRepository.findByPredictionAndUser(command.predictionId(), command.userId());
        if (existing.isPresent()) {
            Reaction reaction = existing.get();
            reaction.changeEmoji(command.emoji());
            reactionRepository.save(reaction);

            DomainEventPublisher.publish(new ReactionAdded(command, prediction.userId()));
            return reaction.id();
        }

        Reaction reaction = new Reaction(command);
        reactionRepository.save(reaction);

        DomainEventPublisher.publish(new ReactionAdded(command, prediction.userId()));
        return reaction.id();
    }
}
