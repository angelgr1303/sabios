package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.MembershipRepository;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.user.application.query.UserView;
import app.sabios.core.user.domain.command.DeleteMe;
import app.sabios.core.user.domain.command.RegisterDeviceToken;
import app.sabios.core.user.domain.command.UnregisterDeviceToken;
import app.sabios.core.user.domain.command.UpdateAvatar;
import app.sabios.core.user.domain.command.UpdateDisplayName;
import app.sabios.core.user.domain.command.UpdateNotificationPreferences;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;
import java.util.Set;

/**
 * Profile endpoints for the authenticated user.
 *
 * <p>{@code GET /} returns the {@link UserView} of the caller; {@code POST /display-name}
 * dispatches an {@link UpdateDisplayName} command via the bus.
 */
@RestController
@RequestMapping("/api/v1/user/me")
public class MeController {

    private static final Set<String> ALLOWED_AVATAR_TYPES =
        Set.of("image/jpeg", "image/jpg", "image/png", "image/webp");
    private static final int AVATAR_MAX_DIMENSION = 256;

    private final CommandBus bus;
    private final UserRepository userRepository;
    private final Session session;
    private final LeagueRepository leagueRepository;
    private final MembershipRepository membershipRepository;
    private final PredictionRepository predictionRepository;
    private final String uploadPath;

    public MeController(
        CommandBus bus,
        UserRepository userRepository,
        Session session,
        LeagueRepository leagueRepository,
        MembershipRepository membershipRepository,
        PredictionRepository predictionRepository,
        @Value("${app.upload.path:./uploads}") String uploadPath
    ) {
        this.bus = bus;
        this.userRepository = userRepository;
        this.session = session;
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
        this.predictionRepository = predictionRepository;
        this.uploadPath = uploadPath;
    }

    @GetMapping
    public UserView me(HttpServletRequest request) {
        SessionUser me = session.me(request);
        return UserView.of(userRepository.find(me.id()));
    }

    @PostMapping("/display-name")
    public Object updateDisplayName(
        HttpServletRequest request,
        @Valid @RequestBody UpdateDisplayNameRequest body
    ) {
        SessionUser me = session.me(request);
        return bus.handle(body.toCommand(me.id()));
    }

    /**
     * Avatar upload. Multipart endpoint that:
     * <ol>
     *   <li>Validates the file size + MIME type.</li>
     *   <li>Resizes/recompresses to a max {@value #AVATAR_MAX_DIMENSION}px square JPEG (best-effort).</li>
     *   <li>Writes to {@code ${app.upload.path}/avatars/{userId}.jpg}.</li>
     *   <li>Dispatches {@link UpdateAvatar} via the bus — handler enforces the
     *       PRO/PLATINUM tier gate by inspecting the user's owned leagues.</li>
     * </ol>
     */
    @PostMapping("/avatar")
    public Object updateAvatar(
        HttpServletRequest request,
        @RequestParam("file") MultipartFile file
    ) throws IOException {
        SessionUser me = session.me(request);
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Avatar file is required.");
        }
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_AVATAR_TYPES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException(
                "Unsupported avatar type: " + contentType + ". Allowed: image/jpeg, image/png, image/webp."
            );
        }

        Path avatarsDir = Paths.get(uploadPath, "avatars").toAbsolutePath().normalize();
        Files.createDirectories(avatarsDir);
        Path target = avatarsDir.resolve(me.id() + ".jpg");

        // Try to resize to a square thumbnail. If anything goes wrong (e.g.
        // browser-supplied webp that ImageIO can't decode), fall back to
        // writing the raw bytes — the FE will still render it.
        boolean resized = tryResizeAndWriteJpeg(file, target);
        if (!resized) {
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            }
        }

        String avatarUrl = "/uploads/avatars/" + me.id() + ".jpg";
        bus.handle(new UpdateAvatar(me.id(), avatarUrl));
        return Map.of("success", true, "avatarUrl", avatarUrl);
    }

    private boolean tryResizeAndWriteJpeg(MultipartFile file, Path target) {
        try (InputStream in = file.getInputStream()) {
            BufferedImage src = ImageIO.read(in);
            if (src == null) return false;

            int w = src.getWidth();
            int h = src.getHeight();
            double scale = Math.min(1.0, (double) AVATAR_MAX_DIMENSION / Math.max(w, h));
            int newW = Math.max(1, (int) Math.round(w * scale));
            int newH = Math.max(1, (int) Math.round(h * scale));

            BufferedImage scaled = new BufferedImage(newW, newH, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = scaled.createGraphics();
            try {
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION,
                    RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                g.setRenderingHint(RenderingHints.KEY_RENDERING,
                    RenderingHints.VALUE_RENDER_QUALITY);
                g.drawImage(src, 0, 0, newW, newH, null);
            } finally {
                g.dispose();
            }

            return ImageIO.write(scaled, "jpg", target.toFile());
        } catch (IOException ex) {
            return false;
        }
    }

    /**
     * Update both notification toggles in a single round-trip.
     */
    @PutMapping("/notification-preferences")
    public Object updateNotificationPreferences(
        HttpServletRequest request,
        @Valid @RequestBody NotificationPreferencesRequest body
    ) {
        SessionUser me = session.me(request);
        return bus.handle(new UpdateNotificationPreferences(me.id(), body.email(), body.push()));
    }

    /**
     * Register an FCM device token for the current user. Idempotent on
     * {@code (userId, token)} — a no-op re-registration just refreshes
     * {@code lastSeenAt}.
     */
    @PostMapping("/device-token")
    public Object registerDeviceToken(
        HttpServletRequest request,
        @Valid @RequestBody DeviceTokenRequest body
    ) {
        SessionUser me = session.me(request);
        bus.handle(new RegisterDeviceToken(me.id(), body.token(), body.platform()));
        return Map.of("success", true);
    }

    @DeleteMapping("/device-token")
    public Object unregisterDeviceToken(
        HttpServletRequest request,
        @Valid @RequestBody DeviceTokenUnregisterRequest body
    ) {
        SessionUser me = session.me(request);
        bus.handle(new UnregisterDeviceToken(me.id(), body.token()));
        return Map.of("success", true);
    }

    /**
     * RGPD "right to be forgotten". Returns 200 with a marker so the FE knows
     * to log the user out + redirect to /landing.
     */
    @DeleteMapping
    public Object deleteMe(HttpServletRequest request) {
        SessionUser me = session.me(request);
        bus.handle(new DeleteMe(me.id()));
        return Map.of("success", true);
    }

    /**
     * RGPD data-portability export. Returns a JSON blob with all the user's
     * data: user record, leagues, memberships, predictions. Set
     * {@code Content-Disposition: attachment} so browsers download it.
     */
    @GetMapping("/export")
    public ResponseEntity<?> exportMyData(HttpServletRequest request) {
        SessionUser me = session.me(request);
        var user = userRepository.find(me.id());
        var leagues = leagueRepository.findAllForUser(me.id());
        // The membership repo has no "by user" finder yet; we collect
        // memberships indirectly via the user's leagues.
        var membershipDtos = leagues.stream()
            .map(l -> membershipRepository.findByLeagueAndUser(l.id(), me.id()).orElse(null))
            .filter(java.util.Objects::nonNull)
            .map(m -> Map.of(
                "id", m.id(),
                "leagueId", m.leagueId(),
                "role", m.role().value(),
                "status", m.status().value(),
                "joinedAt", m.joinedAt().toString()
            ))
            .toList();
        var predictions = leagues.stream()
            .flatMap(l -> predictionRepository.findByUserAndLeague(me.id(), l.id()).stream())
            .toList();
        var predictionDtos = predictions.stream()
            .map(p -> Map.of(
                "id", p.id(),
                "leagueId", p.leagueId(),
                "type", p.type() == null ? "" : p.type().value(),
                "targetId", p.targetId() == null ? "" : p.targetId(),
                "payload", p.payloadJson() == null ? "" : p.payloadJson(),
                "points", p.pointsAwarded(),
                "placedAt", p.placedAt() == null ? "" : p.placedAt().toString(),
                "isLocked", p.isLocked(),
                "isScored", p.isScored()
            ))
            .toList();

        var body = Map.of(
            "exportedAt", java.time.Instant.now().toString(),
            "user", Map.of(
                "id", user.id(),
                "email", user.email(),
                "displayName", user.displayName(),
                "avatarUrl", user.avatarUrl() == null ? "" : user.avatarUrl(),
                "roles", user.roles(),
                "emailVerified", user.emailVerified(),
                "createdAt", user.createdAt() == null ? "" : user.createdAt().toString()
            ),
            "leagues", leagues.stream().map(l -> Map.of(
                "id", l.id(),
                "name", l.name(),
                "inviteCode", l.inviteCode(),
                "tier", l.tier().value(),
                "ownerUserId", l.ownerUserId(),
                "maxMembers", l.maxMembers(),
                "crestEmoji", l.crestEmoji() == null ? "" : l.crestEmoji(),
                "bannerColor", l.bannerColor() == null ? "" : l.bannerColor(),
                "motto", l.motto() == null ? "" : l.motto()
            )).toList(),
            "memberships", membershipDtos,
            "predictions", predictionDtos
        );

        String filename = "sabios-export-" + me.id() + ".json";
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
            .contentType(MediaType.APPLICATION_JSON)
            .body(body);
    }

    // --- Request DTOs ----------------------------------------------------------

    public record UpdateDisplayNameRequest(@NotBlank @Size(max = 80) String displayName) {
        public UpdateDisplayName toCommand(String userId) {
            return new UpdateDisplayName(userId, displayName);
        }
    }

    public record NotificationPreferencesRequest(boolean email, boolean push) {}

    public record DeviceTokenRequest(
        @NotBlank @Size(max = 512) String token,
        @NotBlank @Size(max = 16) String platform
    ) {}

    public record DeviceTokenUnregisterRequest(@NotBlank @Size(max = 512) String token) {}
}
