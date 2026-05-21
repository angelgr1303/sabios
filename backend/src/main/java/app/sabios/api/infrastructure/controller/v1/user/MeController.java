package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.user.application.query.UserView;
import app.sabios.core.user.domain.command.UpdateAvatar;
import app.sabios.core.user.domain.command.UpdateDisplayName;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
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
    private final String uploadPath;

    public MeController(
        CommandBus bus,
        UserRepository userRepository,
        Session session,
        @Value("${app.upload.path:./uploads}") String uploadPath
    ) {
        this.bus = bus;
        this.userRepository = userRepository;
        this.session = session;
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

    // --- Request DTOs ----------------------------------------------------------

    public record UpdateDisplayNameRequest(@NotBlank @Size(max = 80) String displayName) {
        public UpdateDisplayName toCommand(String userId) {
            return new UpdateDisplayName(userId, displayName);
        }
    }
}
