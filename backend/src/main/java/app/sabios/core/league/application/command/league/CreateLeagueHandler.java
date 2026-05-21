package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.league.infrastructure.config.TierConfig;
import app.sabios.core.league.infrastructure.service.InviteCodeGenerator;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Creates a new league plus the owner's seat (an active {@code Membership}
 * with role={@code owner}). Invite codes are allocated by {@link InviteCodeGenerator}.
 *
 * <p>Both writes happen inside the same transaction wrapped by {@code CommandBus}.
 * The {@code LeagueCreated} event is buffered in {@code DomainEventPublisher}
 * and dispatched after commit.</p>
 */
@Component
public class CreateLeagueHandler implements CommandHandler<CreateLeague> {

    private final LeagueRepository leagueRepository;
    private final MembershipRepository membershipRepository;
    private final InviteCodeGenerator inviteCodeGenerator;
    private final TierConfig tierConfig;

    public CreateLeagueHandler(
        LeagueRepository leagueRepository,
        MembershipRepository membershipRepository,
        InviteCodeGenerator inviteCodeGenerator,
        TierConfig tierConfig
    ) {
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
        this.inviteCodeGenerator = inviteCodeGenerator;
        this.tierConfig = tierConfig;
    }

    @Override
    public Object handle(CreateLeague command) {
        String inviteCode = inviteCodeGenerator.next();
        League league = new League(command, inviteCode, tierConfig.freeMaxMembers());
        leagueRepository.save(league);

        Membership owner = Membership.createOwnerSeat(
            UUID.randomUUID().toString(),
            league.id(),
            command.ownerUserId()
        );
        membershipRepository.save(owner);
        return null;
    }
}
