package app.sabios.core.league.infrastructure.listener.email;

import app.sabios.core.league.domain.event.MemberJoinedLeague;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.SpringEvent;
import app.sabios.shared.infrastructure.async.AsyncConfig;
import app.sabios.shared.infrastructure.email.EmailService;
import app.sabios.shared.infrastructure.push.PushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.HashMap;
import java.util.Map;

/**
 * When a new member joins a league, send the owner an email + push to let
 * them know their porra is growing.
 */
@Component
public class OnMemberJoinedNotifyOwnerSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnMemberJoinedNotifyOwnerSpringListener.class);

    private final LeagueRepository leagueRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final PushService pushService;

    public OnMemberJoinedNotifyOwnerSpringListener(
        LeagueRepository leagueRepository,
        UserRepository userRepository,
        EmailService emailService,
        PushService pushService
    ) {
        this.leagueRepository = leagueRepository;
        this.userRepository = userRepository;
        this.emailService = emailService;
        this.pushService = pushService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<MemberJoinedLeague> event) {
        var domain = event.getDomainEvent();
        var command = domain.command();
        if (command == null) return;

        // JoinLeague carries inviteCode (not leagueId) so we resolve the
        // league through the invite code lookup.
        League league = leagueRepository.findByInviteCode(command.inviteCode()).orElse(null);
        if (league == null) return;

        User owner = userRepository.findBy(league.ownerUserId()).orElse(null);
        if (owner == null) return;
        if (owner.id().equals(command.userId())) {
            // Owner joining their own freshly-created league — no notification.
            return;
        }

        User joiner = userRepository.findBy(command.userId()).orElse(null);
        String joinerName = joiner == null || joiner.displayName() == null ? "Un sabio" : joiner.displayName();

        if (owner.emailNotificationsEnabled()) {
            emailService.send(
                owner.email(),
                joinerName + " se ha unido a " + league.name(),
                "someone_joined_league",
                Map.of(
                    "ownerName", owner.displayName() == null ? "sabio" : owner.displayName(),
                    "joinerName", joinerName,
                    "leagueName", league.name(),
                    "leagueUrl", emailService.baseUrl() + "/leagues/" + league.id()
                )
            );
        }

        Map<String, String> data = new HashMap<>();
        data.put("type", "league_member_joined");
        data.put("leagueId", league.id());
        pushService.sendToUser(
            owner.id(),
            "Nuevo miembro en " + league.name(),
            joinerName + " se acaba de unir.",
            data
        );
        log.info("[notify] notified owner {} of join — leagueId={}, joiner={}", owner.id(), league.id(), command.userId());
    }
}
