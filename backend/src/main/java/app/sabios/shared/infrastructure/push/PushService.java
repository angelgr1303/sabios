package app.sabios.shared.infrastructure.push;

import app.sabios.core.user.domain.model.DeviceToken;
import app.sabios.core.user.domain.model.DeviceTokenRepository;
import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.Notification;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.FileInputStream;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Sends FCM HTTP v1 messages.
 *
 * <p>Loads the service-account JSON from {@code FCM_SERVICE_ACCOUNT_PATH} at
 * startup. If unset, blank, or pointing at a missing file → log WARN once and
 * make every {@code sendXxx} a no-op. This lets us boot locally with no
 * Firebase project at all.</p>
 *
 * <p>Respects the user's {@code pushNotificationsEnabled} flag: if disabled, we
 * skip the send entirely.</p>
 */
@Service
public class PushService {

    private static final Logger log = LoggerFactory.getLogger(PushService.class);

    private final UserRepository userRepository;
    private final DeviceTokenRepository deviceTokenRepository;

    @Value("${app.fcm.service-account-path:}")
    private String serviceAccountPath;

    @Value("${app.fcm.enabled:false}")
    private boolean enabledFlag;

    private FirebaseApp firebaseApp;
    private boolean ready = false;

    public PushService(UserRepository userRepository, DeviceTokenRepository deviceTokenRepository) {
        this.userRepository = userRepository;
        this.deviceTokenRepository = deviceTokenRepository;
    }

    @PostConstruct
    void initFirebase() {
        if (!enabledFlag) {
            log.warn("[push] PushService is DISABLED (app.fcm.enabled=false). All sends will be no-ops.");
            return;
        }
        if (serviceAccountPath == null || serviceAccountPath.isBlank()) {
            log.warn("[push] FCM_SERVICE_ACCOUNT_PATH unset — push notifications disabled.");
            return;
        }
        if (!Files.exists(Paths.get(serviceAccountPath))) {
            log.warn("[push] FCM service account file not found at {} — push notifications disabled.",
                serviceAccountPath);
            return;
        }
        try (FileInputStream in = new FileInputStream(serviceAccountPath)) {
            GoogleCredentials credentials = GoogleCredentials.fromStream(in);
            FirebaseOptions options = FirebaseOptions.builder()
                .setCredentials(credentials)
                .build();
            this.firebaseApp = FirebaseApp.getApps().isEmpty()
                ? FirebaseApp.initializeApp(options)
                : FirebaseApp.getInstance();
            this.ready = true;
            log.info("[push] PushService READY — FCM initialised from {}", serviceAccountPath);
        } catch (Exception ex) {
            log.warn("[push] Failed to initialise FCM: {} — push notifications disabled.", ex.getMessage());
        }
    }

    public boolean isEnabled() {
        return ready;
    }

    /**
     * Sends a push to every active device token registered for {@code userId},
     * provided the user has {@code pushNotificationsEnabled = true}.
     *
     * <p>Invalid / stale tokens (FCM error {@code UNREGISTERED} or
     * {@code INVALID_ARGUMENT}) are pruned from the DB so we don't keep
     * retrying them.</p>
     */
    public void sendToUser(String userId, String title, String body, Map<String, String> data) {
        if (!ready) {
            log.debug("[push] skipped (not ready) — userId={}, title={}", userId, title);
            return;
        }
        if (userId == null) return;

        User user = userRepository.findBy(userId).orElse(null);
        if (user == null) return;
        if (!user.pushNotificationsEnabled()) {
            log.debug("[push] skipped (user opted out) — userId={}", userId);
            return;
        }

        List<DeviceToken> tokens = deviceTokenRepository.findByUser(userId);
        if (tokens.isEmpty()) {
            log.debug("[push] no device tokens — userId={}", userId);
            return;
        }

        Map<String, String> safeData = data == null ? new HashMap<>() : new HashMap<>(data);
        for (DeviceToken dt : tokens) {
            try {
                Message message = Message.builder()
                    .setToken(dt.token())
                    .setNotification(Notification.builder()
                        .setTitle(title)
                        .setBody(body)
                        .build())
                    .putAllData(safeData)
                    .build();
                FirebaseMessaging.getInstance(firebaseApp).send(message);
                log.info("[push] sent — userId={}, platform={}", userId, dt.platform().value());
            } catch (FirebaseMessagingException ex) {
                String code = ex.getMessagingErrorCode() != null ? ex.getMessagingErrorCode().name() : "UNKNOWN";
                if ("UNREGISTERED".equals(code) || "INVALID_ARGUMENT".equals(code) || "REGISTRATION_TOKEN_NOT_REGISTERED".equals(code)) {
                    log.info("[push] pruning stale token — userId={}, code={}", userId, code);
                    deviceTokenRepository.deleteByToken(dt.token());
                } else {
                    log.warn("[push] FCM send failed — userId={}, code={}, err={}", userId, code, ex.getMessage());
                }
            } catch (Exception ex) {
                log.warn("[push] send failed — userId={}, err={}", userId, ex.getMessage());
            }
        }
    }
}
