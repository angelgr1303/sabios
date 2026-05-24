package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.shared.infrastructure.push.WebPushService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Admin endpoint for broadcasting a web push notification to all
 * subscribed users. Gated by {@code hasRole('ADMIN')}.
 */
@RestController
@RequestMapping("/api/v1/admin/push")
@PreAuthorize("hasRole('ADMIN')")
public class AdminPushController {

    private final WebPushService webPushService;

    public AdminPushController(WebPushService webPushService) {
        this.webPushService = webPushService;
    }

    @PostMapping("/broadcast")
    public Map<String, Object> broadcast(@RequestBody BroadcastRequest request) {
        int sent = webPushService.sendToAll(request.title(), request.body(), request.url());
        return Map.of("success", true, "sent", sent);
    }

    public record BroadcastRequest(String title, String body, String url) {
    }
}
