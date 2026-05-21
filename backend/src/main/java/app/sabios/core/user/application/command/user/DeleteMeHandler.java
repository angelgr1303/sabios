package app.sabios.core.user.application.command.user;

import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.user.domain.command.DeleteMe;
import app.sabios.core.user.domain.model.DeviceTokenRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandHandler;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;

/**
 * Handles {@link DeleteMe} — the RGPD "delete my account" flow.
 *
 * <p>Strategy:</p>
 * <ol>
 *   <li>Anonymize the user aggregate (email, displayName, hash all wiped).</li>
 *   <li>Wipe device tokens so we never push to a deleted account.</li>
 *   <li>For each league they own: transfer ownership to the oldest non-owner
 *       active member, or delete the league outright if no other members
 *       remain.</li>
 *   <li>The user row stays so predictions / leaderboard history still resolves
 *       to "Usuario eliminado".</li>
 * </ol>
 *
 * <p>This handler intentionally short-circuits direct table writes (rather than
 * routing through aggregates) for the cross-context cleanup because owner
 * transfer doesn't have a dedicated domain event in the current skeleton —
 * the leader can refactor at merge.</p>
 */
@Component
public class DeleteMeHandler implements CommandHandler<DeleteMe> {

    private static final Logger log = LoggerFactory.getLogger(DeleteMeHandler.class);

    private final UserRepository userRepository;
    private final DeviceTokenRepository deviceTokenRepository;
    private final LeagueRepository leagueRepository;
    private final MembershipRepository membershipRepository;

    @PersistenceContext
    private EntityManager em;

    public DeleteMeHandler(
        UserRepository userRepository,
        DeviceTokenRepository deviceTokenRepository,
        LeagueRepository leagueRepository,
        MembershipRepository membershipRepository
    ) {
        this.userRepository = userRepository;
        this.deviceTokenRepository = deviceTokenRepository;
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
    }

    @Override
    public Object handle(DeleteMe command) {
        User user = userRepository.find(command.userId());

        // 1. Wipe push targets.
        deviceTokenRepository.deleteByUser(user.id());

        // 2. Wipe verification & reset tokens.
        em.createQuery("DELETE FROM EmailVerificationToken t WHERE t.userId = :uid")
            .setParameter("uid", user.id())
            .executeUpdate();
        em.createQuery("DELETE FROM PasswordResetToken t WHERE t.userId = :uid")
            .setParameter("uid", user.id())
            .executeUpdate();

        // 3. Owner-transfer / delete leagues they own.
        List<League> ownedLeagues = leagueRepository.findByOwner(user.id());
        for (League league : ownedLeagues) {
            List<Membership> active = membershipRepository.findActiveByLeague(league.id());
            Membership successor = active.stream()
                .filter(m -> !m.userId().equals(user.id()))
                .min(Comparator.comparing(Membership::joinedAt))
                .orElse(null);
            if (successor == null) {
                // Sole member — hard-delete the league. Bypasses LeagueDeleted
                // event since no cross-context state needs to know.
                em.createQuery("DELETE FROM Membership m WHERE m.leagueId = :lid")
                    .setParameter("lid", league.id())
                    .executeUpdate();
                em.createQuery("DELETE FROM League l WHERE l.id = :lid")
                    .setParameter("lid", league.id())
                    .executeUpdate();
                log.info("[delete-me] hard-deleted sole-owner league {}", league.id());
            } else {
                // Transfer ownership at the data layer (no public mutator for
                // this — it's an admin-grade flow).
                em.createQuery("UPDATE League l SET l.ownerUserId = :newOwner WHERE l.id = :lid")
                    .setParameter("newOwner", successor.userId())
                    .setParameter("lid", league.id())
                    .executeUpdate();
                em.createQuery("UPDATE Membership m SET m.role.value = 'owner' WHERE m.id = :mid")
                    .setParameter("mid", successor.id())
                    .executeUpdate();
                em.createQuery("UPDATE Membership m SET m.role.value = 'member' WHERE m.leagueId = :lid AND m.userId = :uid")
                    .setParameter("lid", league.id())
                    .setParameter("uid", user.id())
                    .executeUpdate();
                log.info("[delete-me] transferred ownership of league {} to user {}", league.id(), successor.userId());
            }
        }

        // 4. Anonymize the user aggregate.
        user.anonymize();
        userRepository.save(user);

        return user.id();
    }
}
