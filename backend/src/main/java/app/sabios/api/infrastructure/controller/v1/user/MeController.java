package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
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
import app.sabios.core.user.domain.command.SavePushSubscription;
import app.sabios.core.user.domain.command.DeletePushSubscription;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.drew.imaging.ImageMetadataReader;
import com.drew.metadata.Metadata;
import com.drew.metadata.exif.ExifIFD0Directory;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Profile endpoints for the authenticated user.
 *
 * <p>{@code GET /} returns the {@link UserView} of the caller; {@code POST /display-name}
 * dispatches an {@link UpdateDisplayName} command via the bus.
 *
 * <p>Avatar upload pipeline (hardened):
 * <ol>
 *   <li>Whitelist content type (<em>jpeg/png/webp only</em> — SVG rejected
 *       since SVG can carry script tags / XSS payloads).</li>
 *   <li>Inspect the actual bytes' magic number — don't trust the
 *       browser-supplied {@code Content-Type}.</li>
 *   <li>Re-encode through {@link ImageIO} to strip EXIF and any embedded
 *       metadata.</li>
 *   <li>Save with a server-generated UUID filename — never a user-controlled
 *       path component.</li>
 *   <li>Max size 5 MB enforced by Spring's multipart limit; the global handler
 *       returns HTTP 413 if exceeded.</li>
 * </ol>
 */
@RestController
@RequestMapping("/api/v1/user/me")
public class MeController {

    private static final Set<String> ALLOWED_AVATAR_TYPES =
        Set.of("image/jpeg", "image/jpg", "image/png", "image/webp");
    private static final int AVATAR_MAX_DIMENSION = 256;
    private static final long AVATAR_MAX_BYTES = 5L * 1024 * 1024;

    private final CommandBus bus;
    private final UserRepository userRepository;
    private final Session session;
    private final LeagueRepository leagueRepository;
    private final MembershipRepository membershipRepository;
    private final PredictionRepository predictionRepository;
    private final AuditLog auditLog;
    private final String uploadPath;

    public MeController(
        CommandBus bus,
        UserRepository userRepository,
        Session session,
        LeagueRepository leagueRepository,
        MembershipRepository membershipRepository,
        PredictionRepository predictionRepository,
        AuditLog auditLog,
        @Value("${app.upload.path:./uploads}") String uploadPath
    ) {
        this.bus = bus;
        this.userRepository = userRepository;
        this.session = session;
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
        this.predictionRepository = predictionRepository;
        this.auditLog = auditLog;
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
     * Avatar upload. See class-level docs for the security pipeline.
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
        if (file.getSize() > AVATAR_MAX_BYTES) {
            throw new IllegalArgumentException("Avatar exceeds the 5MB limit.");
        }

        // (1) Content-type whitelist — explicitly reject SVG.
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_AVATAR_TYPES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException(
                "Unsupported avatar type: " + contentType + ". Allowed: image/jpeg, image/png, image/webp."
            );
        }

        byte[] bytes = file.getBytes();

        // (2) Magic-number validation — don't trust the browser-supplied content type.
        if (!looksLikeImage(bytes)) {
            throw new IllegalArgumentException("File contents do not match a supported image format.");
        }

        // (3) Read EXIF orientation BEFORE decoding pixels (iPhone cameras store
        // orientation in metadata instead of rotating the actual pixels).
        int exifOrientation = 1;
        try (ByteArrayInputStream exifIn = new ByteArrayInputStream(bytes)) {
            Metadata exifMeta = ImageMetadataReader.readMetadata(exifIn);
            ExifIFD0Directory dir = exifMeta.getFirstDirectoryOfType(ExifIFD0Directory.class);
            if (dir != null && dir.containsTag(ExifIFD0Directory.TAG_ORIENTATION)) {
                exifOrientation = dir.getInt(ExifIFD0Directory.TAG_ORIENTATION);
            }
        } catch (Exception ignored) { /* no EXIF → default orientation */ }

        // (4) Re-encode through ImageIO to strip EXIF / colour-profile metadata
        // and ensure the output is a clean JPEG. Reject anything ImageIO can't decode.
        BufferedImage src;
        try (ByteArrayInputStream in = new ByteArrayInputStream(bytes)) {
            src = ImageIO.read(in);
        }
        if (src == null) {
            throw new IllegalArgumentException("Image could not be decoded.");
        }
        src = applyExifOrientation(src, exifOrientation);
        BufferedImage scaled = scaleToSquareFit(src);

        // (4) Random UUID filename — never use the user-supplied name.
        Path avatarsDir = Paths.get(uploadPath, "avatars").toAbsolutePath().normalize();
        Files.createDirectories(avatarsDir);
        String filename = me.id() + "-" + UUID.randomUUID() + ".jpg";
        Path target = avatarsDir.resolve(filename);

        // Defence in depth: the resolved path must remain inside the avatars dir.
        if (!target.startsWith(avatarsDir)) {
            throw new IllegalArgumentException("Invalid avatar destination path.");
        }

        boolean written = ImageIO.write(scaled, "jpg", target.toFile());
        if (!written) {
            throw new IllegalStateException("Failed to write avatar JPEG.");
        }

        String avatarUrl = "/uploads/avatars/" + filename;
        bus.handle(new UpdateAvatar(me.id(), avatarUrl));
        auditLog.record(AuditAction.AVATAR_UPDATED, "user:" + me.id(), "url=" + avatarUrl, request);
        return Map.of("success", true, "avatarUrl", avatarUrl);
    }

    /**
     * Inspect the magic number of the uploaded bytes.
     *
     * <ul>
     *   <li>JPEG: starts with {@code FF D8 FF}.</li>
     *   <li>PNG:  starts with {@code 89 50 4E 47 0D 0A 1A 0A}.</li>
     *   <li>WebP: starts with {@code RIFF....WEBP}.</li>
     * </ul>
     */
    private static BufferedImage applyExifOrientation(BufferedImage img, int orientation) {
        if (orientation <= 1 || orientation > 8) return img;
        int w = img.getWidth();
        int h = img.getHeight();
        AffineTransform t = new AffineTransform();
        boolean swap = false;
        switch (orientation) {
            case 2 -> t.scale(-1, 1); // flip H
            case 3 -> { t.translate(w, h); t.rotate(Math.PI); } // 180°
            case 4 -> t.scale(1, -1); // flip V
            case 5 -> { t.rotate(Math.PI / 2); t.scale(1, -1); swap = true; }
            case 6 -> { t.translate(h, 0); t.rotate(Math.PI / 2); swap = true; } // 90° CW
            case 7 -> { t.scale(-1, 1); t.translate(-h, 0); t.rotate(Math.PI / 2); swap = true; }
            case 8 -> { t.translate(0, w); t.rotate(-Math.PI / 2); swap = true; } // 90° CCW
        }
        int outW = swap ? h : w;
        int outH = swap ? w : h;
        BufferedImage out = new BufferedImage(outW, outH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        try {
            g.setTransform(t);
            g.drawImage(img, 0, 0, null);
        } finally {
            g.dispose();
        }
        return out;
    }

    private static boolean looksLikeImage(byte[] b) {
        if (b == null || b.length < 12) return false;
        // JPEG
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return true;
        // PNG
        if ((b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47
            && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) return true;
        // WebP — 'RIFF' + 4 size bytes + 'WEBP'
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
            && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return true;
        return false;
    }

    private static BufferedImage scaleToSquareFit(BufferedImage src) {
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
        return scaled;
    }

    /**
     * Update both notification toggles in a single round-trip.
     */
    @PutMapping("/notification-preferences")
    public Map<String, Object> updateNotificationPreferences(
        HttpServletRequest request,
        @Valid @RequestBody NotificationPreferencesRequest body
    ) {
        SessionUser me = session.me(request);
        bus.handle(new UpdateNotificationPreferences(me.id(), body.email(), body.push()));
        // Wrap response in JSON Map — bare String / null bodies trip Angular's
        // HttpClient JSON parser on the client.
        return Map.of("success", true);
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
        @RequestParam("token") String token
    ) {
        SessionUser me = session.me(request);
        bus.handle(new UnregisterDeviceToken(me.id(), token));
        return Map.of("success", true);
    }

    /**
     * Save a Web Push subscription (VAPID). The body mirrors the browser's
     * {@code PushSubscription} JSON shape.
     */
    @PostMapping("/push-subscription")
    public Object savePushSubscription(
        HttpServletRequest request,
        @Valid @RequestBody PushSubscriptionRequest body
    ) {
        SessionUser me = session.me(request);
        bus.handle(new SavePushSubscription(me.id(), body.endpoint(), body.p256dh(), body.auth()));
        return Map.of("success", true);
    }

    /**
     * Remove a Web Push subscription by endpoint.
     */
    @DeleteMapping("/push-subscription")
    public Object deletePushSubscription(
        HttpServletRequest request,
        @Valid @RequestBody DeletePushSubscriptionRequest body
    ) {
        SessionUser me = session.me(request);
        bus.handle(new DeletePushSubscription(me.id(), body.endpoint()));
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
        auditLog.recordAs(me.id(), AuditAction.USER_ANONYMIZED, "user:" + me.id(), null, request);
        return Map.of("success", true);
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

    /**
     * Web Push subscription request. Flattens the browser's nested
     * {@code { endpoint, keys: { p256dh, auth } }} into top-level fields
     * for backend simplicity.
     */
    public record PushSubscriptionRequest(
        @NotBlank String endpoint,
        @NotBlank @Size(max = 512) String p256dh,
        @NotBlank @Size(max = 512) String auth
    ) {}

    public record DeletePushSubscriptionRequest(
        @NotBlank String endpoint
    ) {}

}
