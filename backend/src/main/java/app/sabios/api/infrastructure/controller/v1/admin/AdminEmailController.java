package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.user.domain.model.User;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.infrastructure.email.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/email")
@PreAuthorize("hasRole('ADMIN')")
public class AdminEmailController {

    private static final Logger log = LoggerFactory.getLogger(AdminEmailController.class);

    private final EmailService emailService;
    private final UserRepository userRepository;

    public AdminEmailController(EmailService emailService, UserRepository userRepository) {
        this.emailService = emailService;
        this.userRepository = userRepository;
    }

    @PostMapping("/broadcast")
    public Map<String, Object> broadcast(@RequestBody BroadcastEmailRequest request) {
        List<User> users = userRepository.all();
        List<User> eligible = users.stream()
                .filter(User::emailNotificationsEnabled)
                .filter(u -> u.email() != null && !u.email().endsWith("@sabios.deleted"))
                .toList();

        int queued = 0;
        for (User user : eligible) {
            Map<String, Object> model = new HashMap<>();
            model.put("subject", request.subject());
            model.put("body", request.body());
            model.put("ctaUrl", request.ctaUrl() != null ? request.ctaUrl() : "");
            model.put("ctaLabel", request.ctaLabel() != null ? request.ctaLabel() : "");
            model.put("displayName", user.displayName() != null ? user.displayName() : "Sabio");
            emailService.send(user.email(), request.subject(), "broadcast", model);
            queued++;
        }

        log.info("[admin-email] broadcast queued — subject='{}', eligible={}, total={}", request.subject(), queued, users.size());
        return Map.of("success", true, "sent", queued);
    }

    public record BroadcastEmailRequest(String subject, String body, String ctaUrl, String ctaLabel) {
    }
}
