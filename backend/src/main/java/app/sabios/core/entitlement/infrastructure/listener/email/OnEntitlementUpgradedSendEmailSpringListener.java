package app.sabios.core.entitlement.infrastructure.listener.email;

import app.sabios.core.entitlement.domain.event.EntitlementUpgradedToPro;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.SpringEvent;
import app.sabios.shared.infrastructure.async.AsyncConfig;
import app.sabios.shared.infrastructure.email.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;

/**
 * Sends the "Liga PRO activada" email to the user who purchased the upgrade.
 */
@Component
public class OnEntitlementUpgradedSendEmailSpringListener {

    private static final Logger log = LoggerFactory.getLogger(OnEntitlementUpgradedSendEmailSpringListener.class);

    private final UserRepository userRepository;
    private final LeagueRepository leagueRepository;
    private final EmailService emailService;

    public OnEntitlementUpgradedSendEmailSpringListener(
        UserRepository userRepository,
        LeagueRepository leagueRepository,
        EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.leagueRepository = leagueRepository;
        this.emailService = emailService;
    }

    @Async(AsyncConfig.NOTIFICATION_EXECUTOR)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void on(SpringEvent<EntitlementUpgradedToPro> event) {
        var domain = event.getDomainEvent();
        var command = domain.command();
        if (command == null) return;
        String leagueId = command.leagueId();
        String purchaserId = command.purchasedByUserId();
        if (purchaserId == null) return;

        User user = userRepository.findBy(purchaserId).orElse(null);
        if (user == null) return;
        if (!user.emailNotificationsEnabled()) return;

        League league = leagueRepository.findBy(leagueId).orElse(null);
        if (league == null) return;

        emailService.send(
            user.email(),
            "Liga PRO activada · " + league.name(),
            "league_upgraded",
            Map.of(
                "displayName", user.displayName() == null ? "sabio" : user.displayName(),
                "leagueName", league.name(),
                "leagueUrl", emailService.baseUrl() + "/leagues/" + league.id()
            )
        );
        log.info("[email] league-upgraded sent — leagueId={}, userId={}", leagueId, purchaserId);
    }
}
