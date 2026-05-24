package app.sabios.shared.infrastructure.push;

import app.sabios.core.league.domain.model.Membership;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.user.domain.model.PushSubscription;
import app.sabios.core.user.domain.model.PushSubscriptionRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.GeneralSecurityException;
import java.security.Security;
import java.util.List;
import java.util.Map;

/**
 * Sends Web Push notifications via the VAPID protocol.
 *
 * <p>Loads the VAPID key pair from config at startup. If unset or blank the
 * service degrades to a no-op with a WARN log, mirroring the FCM service's
 * graceful-off pattern.</p>
 *
 * <p>The payload follows the format Angular's ngsw expects:
 * <pre>{@code
 * {
 *   "notification": {
 *     "title": "Sabios",
 *     "body": "...",
 *     "icon": "/assets/icons/icon-192x192.png",
 *     "data": { "url": "/home/matches" }
 *   }
 * }
 * }</pre>
 */
@Service
public class WebPushService {

    private static final Logger log = LoggerFactory.getLogger(WebPushService.class);

    private final UserRepository userRepository;
    private final PushSubscriptionRepository subscriptionRepository;
    private final MembershipRepository membershipRepository;
    private final ObjectMapper objectMapper;

    @Value("${app.push.enabled:false}")
    private boolean enabledFlag;

    @Value("${app.push.vapid-public-key:}")
    private String vapidPublicKey;

    @Value("${app.push.vapid-private-key:}")
    private String vapidPrivateKey;

    @Value("${app.push.vapid-subject:mailto:angel13almansa@gmail.com}")
    private String vapidSubject;

    private PushService pushService;
    private boolean ready = false;

    public WebPushService(
        UserRepository userRepository,
        PushSubscriptionRepository subscriptionRepository,
        MembershipRepository membershipRepository,
        ObjectMapper objectMapper
    ) {
        this.userRepository = userRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.membershipRepository = membershipRepository;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    void init() {
        if (!enabledFlag) {
            log.warn("[webpush] WebPushService is DISABLED (app.push.enabled=false). All sends will be no-ops.");
            return;
        }
        if (vapidPublicKey == null || vapidPublicKey.isBlank()
            || vapidPrivateKey == null || vapidPrivateKey.isBlank()) {
            log.warn("[webpush] VAPID keys not configured — web push disabled.");
            return;
        }
        try {
            if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
                Security.addProvider(new BouncyCastleProvider());
            }
            this.pushService = new PushService(vapidPublicKey, vapidPrivateKey, vapidSubject);
            this.ready = true;
            log.info("[webpush] WebPushService READY — VAPID configured.");
        } catch (GeneralSecurityException ex) {
            log.warn("[webpush] Failed to initialise VAPID push: {} — web push disabled.", ex.getMessage());
        }
    }

    public boolean isEnabled() {
        return ready;
    }

    /**
     * Sends a web push to every active subscription for {@code userId},
     * provided the user has {@code pushNotificationsEnabled = true}.
     *
     * <p>Stale subscriptions (HTTP 410 Gone from the push service) are
     * automatically pruned.</p>
     *
     * @param userId target user
     * @param title  notification title
     * @param body   notification body text
     * @param url    deep-link path inside the app (e.g. "/home/leagues")
     */
    public void send(String userId, String title, String body, String url) {
        if (!ready) {
            log.debug("[webpush] skipped (not ready) — userId={}, title={}", userId, title);
            return;
        }
        if (userId == null) return;

        User user = userRepository.findBy(userId).orElse(null);
        if (user == null) return;
        if (!user.pushNotificationsEnabled()) {
            log.debug("[webpush] skipped (user opted out) — userId={}", userId);
            return;
        }

        List<PushSubscription> subs = subscriptionRepository.findByUser(userId);
        if (subs.isEmpty()) {
            log.debug("[webpush] no web push subscriptions — userId={}", userId);
            return;
        }

        String payload = buildPayload(title, body, url);

        for (PushSubscription sub : subs) {
            sendToSubscription(sub, payload, userId);
        }
    }

    /**
     * Sends a web push to ALL members of a league.
     *
     * @param leagueId the league whose active members should be notified
     * @param title    notification title
     * @param body     notification body text
     * @param url      deep-link path inside the app
     */
    public void sendToLeagueMembers(String leagueId, String title, String body, String url) {
        if (!ready) return;
        if (leagueId == null) return;

        List<Membership> members = membershipRepository.findActiveByLeague(leagueId);
        for (Membership m : members) {
            send(m.userId(), title, body, url);
        }
    }

    /**
     * Sends a web push to ALL active subscriptions in the database.
     * Used for admin broadcast.
     *
     * @return the number of subscriptions the push was attempted on
     */
    public int sendToAll(String title, String body, String url) {
        if (!ready) {
            log.debug("[webpush] sendToAll skipped (not ready)");
            return 0;
        }
        List<PushSubscription> subs = subscriptionRepository.findAll();
        if (subs.isEmpty()) return 0;

        String payload = buildPayload(title, body, url);
        for (PushSubscription sub : subs) {
            sendToSubscription(sub, payload, sub.userId());
        }
        return subs.size();
    }

    private void sendToSubscription(PushSubscription sub, String payload, String userId) {
        try {
            Notification notification = new Notification(
                sub.endpoint(),
                sub.p256dh(),
                sub.auth(),
                payload.getBytes()
            );
            var response = pushService.send(notification);
            int status = response.getStatusLine().getStatusCode();
            if (status == 410 || status == 404) {
                // Subscription expired — prune it.
                log.info("[webpush] pruning expired subscription — userId={}, status={}", userId, status);
                subscriptionRepository.deleteByEndpoint(sub.endpoint());
            } else if (status >= 400) {
                log.warn("[webpush] push failed — userId={}, status={}, reason={}",
                    userId, status, response.getStatusLine().getReasonPhrase());
            } else {
                log.debug("[webpush] sent — userId={}", userId);
            }
        } catch (Exception ex) {
            log.warn("[webpush] send failed — userId={}, err={}", userId, ex.getMessage());
        }
    }

    /**
     * Builds the Angular ngsw-compatible push payload.
     */
    private String buildPayload(String title, String body, String url) {
        try {
            Map<String, Object> notification = Map.of(
                "title", title == null ? "Sabios" : title,
                "body", body == null ? "" : body,
                "icon", "/assets/icons/icon-192x192.png",
                "data", Map.of("url", url == null ? "/home" : url)
            );
            return objectMapper.writeValueAsString(Map.of("notification", notification));
        } catch (Exception ex) {
            log.warn("[webpush] failed to build payload — falling back to minimal JSON.", ex);
            return "{\"notification\":{\"title\":\"Sabios\",\"body\":\"" + (body == null ? "" : body) + "\"}}";
        }
    }
}
