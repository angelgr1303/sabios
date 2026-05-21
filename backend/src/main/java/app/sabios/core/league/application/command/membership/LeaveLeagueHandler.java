package app.sabios.core.league.application.command.membership;

import app.sabios.core.league.domain.command.LeaveLeague;
import app.sabios.core.league.domain.exception.NotMemberException;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class LeaveLeagueHandler implements CommandHandler<LeaveLeague> {

    private final MembershipRepository membershipRepository;

    public LeaveLeagueHandler(MembershipRepository membershipRepository) {
        this.membershipRepository = membershipRepository;
    }

    @Override
    public Object handle(LeaveLeague command) {
        Membership membership = membershipRepository.findByLeagueAndUser(
                command.leagueId(), command.userId())
            .filter(m -> m.status().isActive())
            .orElseThrow(() -> new NotMemberException(command.leagueId(), command.userId()));

        membership.leave(command);
        membershipRepository.save(membership);
        return null;
    }
}
