package app.sabios.core.league.application.command.league;

import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.exception.MaxLeaguesReachedException;
import app.sabios.core.league.application.LeagueSeasonState;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.league.infrastructure.config.TierConfig;
import app.sabios.core.league.infrastructure.service.InviteCodeGenerator;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.List;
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
    private final LeagueSeasonState seasonState;

    public CreateLeagueHandler(
        LeagueRepository leagueRepository,
        MembershipRepository membershipRepository,
        InviteCodeGenerator inviteCodeGenerator,
        TierConfig tierConfig,
        LeagueSeasonState seasonState) {
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
        this.inviteCodeGenerator = inviteCodeGenerator;
        this.tierConfig = tierConfig;
        this.seasonState = seasonState;
    }

    @Override
    public Object handle(CreateLeague command) {
        enforceMaxLeaguesPerUser(command.ownerUserId());

        String inviteCode = inviteCodeGenerator.next();
        League league = new League(command, inviteCode, tierConfig.freeMaxMembers());
        // Liga nueva → temporada vigente de su competición. Cuando esa temporada
        // termine, la liga pasa a modo consulta (archivo) y no revive nunca.
        league.bindSeason(seasonState.currentSeason(league.competitionCode()));
        leagueRepository.save(league);

        Membership owner = Membership.createOwnerSeat(
            UUID.randomUUID().toString(),
            league.id(),
            command.ownerUserId()
        );
        membershipRepository.save(owner);
        return null;
    }

    /**
     * The cap is derived from the owner's HIGHEST existing tier. So a user
     * who owns one PLATINUM league gets the PLATINUM cap, even when creating
     * new FREE leagues. Newly registered users with no leagues default to
     * the FREE cap.
     */
    private void enforceMaxLeaguesPerUser(String ownerUserId) {
        List<League> owned = leagueRepository.findByOwner(ownerUserId);
        int cap = tierConfig.maxLeaguesPerUserFor(highestTier(owned));
        if (cap != TierConfig.UNLIMITED && owned.size() >= cap) {
            throw new MaxLeaguesReachedException(ownerUserId, cap);
        }
    }

    private LeagueTier highestTier(List<League> leagues) {
        boolean hasPlatinum = leagues.stream().anyMatch(l -> l.tier().isPlatinum());
        if (hasPlatinum) return LeagueTier.platinum();
        boolean hasPro = leagues.stream().anyMatch(l -> l.tier().isPro());
        if (hasPro) return LeagueTier.pro();
        return LeagueTier.free();
    }
}
