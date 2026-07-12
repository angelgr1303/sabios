package app.sabios.core.league.application.command.membership;

import app.sabios.core.league.domain.command.JoinLeague;
import app.sabios.core.league.domain.exception.AlreadyMemberException;
import app.sabios.core.league.domain.exception.InviteCodeNotFoundException;
import app.sabios.core.league.domain.exception.LeagueFullException;
import app.sabios.core.league.application.LeagueSeasonState;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

@Component
public class JoinLeagueHandler implements CommandHandler<JoinLeague> {

    private final LeagueRepository leagueRepository;
    private final MembershipRepository membershipRepository;
    private final LeagueSeasonState seasonState;

    public JoinLeagueHandler(
        LeagueRepository leagueRepository,
        MembershipRepository membershipRepository,
        LeagueSeasonState seasonState
    ) {
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
        this.seasonState = seasonState;
    }

    @Override
    public Object handle(JoinLeague command) {
        League league = leagueRepository.findByInviteCode(command.inviteCode())
            .orElseThrow(() -> new InviteCodeNotFoundException(command.inviteCode()));

        // Liga archivada (temporada terminada): se conserva para consultar la
        // gráfica y el histórico, pero ya no se puede entrar a jugar.
        if (seasonState.seasonFinished(league)) {
            throw new IllegalStateException("La temporada de esta liga ha terminado: ya no admite nuevos miembros.");
        }

        long activeMembers = membershipRepository.countActiveByLeague(league.id());
        if (league.maxMembers() >= 0 && activeMembers >= league.maxMembers()) {
            throw new LeagueFullException(league.id(), league.maxMembers());
        }

        membershipRepository.findByLeagueAndUser(league.id(), command.userId())
            .ifPresent(existing -> {
                throw new AlreadyMemberException(league.id(), command.userId());
            });

        Membership membership = new Membership(command, league.id());
        membershipRepository.save(membership);
        return null;
    }
}
