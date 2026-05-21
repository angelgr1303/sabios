package app.sabios.core.league.application.command.membership;

import app.sabios.core.league.domain.command.KickMember;
import app.sabios.core.league.domain.exception.NotLeagueOwnerException;
import app.sabios.core.league.domain.exception.NotMemberException;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class KickMemberHandler implements CommandHandler<KickMember> {

    private final LeagueRepository leagueRepository;
    private final MembershipRepository membershipRepository;

    public KickMemberHandler(
        LeagueRepository leagueRepository,
        MembershipRepository membershipRepository
    ) {
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
    }

    @Override
    public Object handle(KickMember command) {
        League league = leagueRepository.find(command.leagueId());
        if (!league.ownerUserId().equals(command.ownerUserId())) {
            throw new NotLeagueOwnerException(league.id(), command.ownerUserId());
        }

        Membership membership = membershipRepository.findByLeagueAndUser(
                command.leagueId(), command.memberUserId())
            .filter(m -> m.status().isActive())
            .orElseThrow(() -> new NotMemberException(command.leagueId(), command.memberUserId()));

        membership.kick(command);
        membershipRepository.save(membership);
        return null;
    }
}
