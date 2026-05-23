package app.sabios.core.league.infrastructure.listener.push;

import app.sabios.core.league.domain.event.MemberJoinedLeague;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.SpringEvent;
import app.sabios.shared.infrastructure.async.AsyncConfig;
import app.sabios.shared.infrastructure.push.WebPushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

/**
 * When a new member joins a league, send a web push to ALL existing members
 * (except the joiner themselves).
 */
@Component
public class OnMemberJoinedWebPushAllMembersSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnMemberJoinedWebPushAllMembersSpringListener.class);

    private final LeagueRepository leagueRepository;
    private final MembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final WebPushService webPushService;

    public OnMemberJoinedWebPushAllMembersSpringListener(
        LeagueRepository leagueRepository,
        MembershipRepository membershipRepository,
        UserRepository userRepository,
        WebPushService webPushService
    ) {
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
        this.userRepository = userRepository;
        this.webPushService = webPushService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<MemberJoinedLeague> event) {
        if (!webPushService.isEnabled()) return;

        var domain = event.getDomainEvent();
        var command = domain.command();
        if (command == null) return;

        League league = leagueRepository.findByInviteCode(command.inviteCode()).orElse(null);
        if (league == null) return;

        User joiner = userRepository.findBy(command.userId()).orElse(null);
        String joinerName = joiner == null || joiner.displayName() == null
            ? "Un sabio" : joiner.displayName();

        List<Membership> members = membershipRepository.findActiveByLeague(league.id());
        for (Membership m : members) {
            // Don't notify the joiner about their own join.
            if (m.userId().equals(command.userId())) continue;

            webPushService.send(
                m.userId(),
                "Nuevo miembro en " + league.name(),
                joinerName + " se ha unido a " + league.name(),
                "/home/leagues"
            );
        }

        log.info("[webpush-notify] member-joined push — leagueId={}, joiner={}", league.id(), command.userId());
    }
}
