package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.core.league.application.LeagueSeasonState;
import app.sabios.core.league.application.query.LeagueSummaryView;
import app.sabios.core.league.application.query.MemberView;
import app.sabios.core.league.domain.command.CreateLeague;
import app.sabios.core.league.domain.command.CustomizeLeague;
import app.sabios.core.league.domain.command.DeleteLeague;
import app.sabios.core.league.domain.command.JoinLeague;
import app.sabios.core.league.domain.command.KickMember;
import app.sabios.core.league.domain.command.LeaveLeague;
import app.sabios.core.league.domain.command.RenameLeague;
import app.sabios.core.league.domain.command.SetLeagueReopen;
import app.sabios.core.league.domain.command.UpdateLeagueSettings;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.infrastructure.domain.model.LeagueHibernateRepository;
import app.sabios.core.league.infrastructure.domain.model.MembershipHibernateRepository;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.user.application.EmailVerificationGuard;
import app.sabios.shared.ddd.CommandBus;

import com.drew.imaging.ImageMetadataReader;
import com.drew.metadata.Metadata;
import com.drew.metadata.exif.ExifIFD0Directory;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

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
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Thin user-facing controller for league CRUD-ish operations.
 *
 * <p>All mutations go through {@link CommandBus#handle(app.sabios.shared.ddd.Command)}.
 * Reads use the {@code Hibernate} repos directly (CQRS read seam).</p>
 *
 * <p>Endpoints that create or join state require a verified email
 * ({@link EmailVerificationGuard}) so we don't accept bookings from
 * unconfirmed accounts.</p>
 */
@RestController
@RequestMapping("/api/v1/user/leagues")
public class UserLeaguesController {

    private static final Set<String> ALLOWED_IMAGE_TYPES =
        Set.of("image/jpeg", "image/jpg", "image/png", "image/webp");
    private static final int CREST_MAX_DIMENSION = 256;
    private static final long CREST_MAX_BYTES = 5L * 1024 * 1024;

    private final CommandBus bus;
    private final Session session;
    private final LeagueHibernateRepository leagueRepository;
    private final MembershipHibernateRepository membershipRepository;
    private final EmailVerificationGuard emailVerification;
    private final AuditLog auditLog;
    private final LeagueSeasonState seasonState;
    private final String uploadPath;

    public UserLeaguesController(
        CommandBus bus,
        Session session,
        LeagueHibernateRepository leagueRepository,
        MembershipHibernateRepository membershipRepository,
        EmailVerificationGuard emailVerification,
        AuditLog auditLog,
        LeagueSeasonState seasonState,
        @Value("${app.upload.path:./uploads}") String uploadPath
    ) {
        this.bus = bus;
        this.session = session;
        this.leagueRepository = leagueRepository;
        this.membershipRepository = membershipRepository;
        this.emailVerification = emailVerification;
        this.auditLog = auditLog;
        this.seasonState = seasonState;
        this.uploadPath = uploadPath;
    }

    @GetMapping
    public List<LeagueSummaryView> list(HttpServletRequest request) {
        SessionUser me = session.me(request);
        List<LeagueSummaryView> views = leagueRepository.findSummariesForUser(me.id());
        views.forEach(v -> v.seasonFinished = seasonState.seasonFinished(v.id));
        return views;
    }

    @PostMapping("/create")
    public Object create(@Valid @RequestBody CreateLeagueRequest body, HttpServletRequest request) {
        SessionUser me = session.me(request);
        emailVerification.requireVerified(me.id());
        return bus.handle(new CreateLeague(
            body.id(), body.name(), me.id(), body.crestEmoji(), body.bannerColor(),
            body.competitionCode(), body.coinsEnabled() != null && body.coinsEnabled(),
            body.splits()
        ));
    }

    @PostMapping("/join")
    public Object join(@Valid @RequestBody JoinLeagueRequest body, HttpServletRequest request) {
        SessionUser me = session.me(request);
        emailVerification.requireVerified(me.id());
        return bus.handle(new JoinLeague(
            UUID.randomUUID().toString(), body.inviteCode(), me.id()
        ));
    }

    @PostMapping("/{id}/rename")
    public Object rename(
        @PathVariable String id,
        @Valid @RequestBody RenameLeagueRequest body,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        return bus.handle(new RenameLeague(id, me.id(), body.name()));
    }

    @PostMapping("/{id}/customize")
    public Object customize(
        @PathVariable String id,
        @Valid @RequestBody CustomizeLeagueRequest body,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        return bus.handle(new CustomizeLeague(
            id, me.id(), body.crestEmoji(), body.bannerColor(), body.motto()
        ));
    }

    /**
     * Re-open globals or per-group predictions for a league. PLATINUM-only and
     * owner-only — both enforced inside the {@code League} aggregate, so this
     * stays a one-line dispatch. {@code scope} is {@code "globals"} or
     * {@code "groups"} (see {@code LeagueReopenScope}).
     */
    @PostMapping("/{id}/reopen")
    public Object reopen(
        @PathVariable String id,
        @Valid @RequestBody ReopenLeagueRequest body,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        bus.handle(new SetLeagueReopen(id, me.id(), body.scope(), body.reopened()));
        return Map.of("success", true);
    }

    /**
     * Update per-league configuration (gear/settings menu). Owner-only — enforced
     * inside the {@code League} aggregate — so this stays a one-line dispatch. The
     * competition is immutable and is never accepted here. Requires a verified
     * email like the other state-changing endpoints.
     */
    @PostMapping("/{id}/settings")
    public Object updateSettings(
        @PathVariable String id,
        @Valid @RequestBody UpdateLeagueSettingsRequest body,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        emailVerification.requireVerified(me.id());
        bus.handle(new UpdateLeagueSettings(
            id, me.id(), body.coinsEnabled(), body.splits(), body.allowedPurchases()));
        return Map.of("success", true);
    }

    @PostMapping("/{id}/leave")
    public Object leave(@PathVariable String id, HttpServletRequest request) {
        SessionUser me = session.me(request);
        return bus.handle(new LeaveLeague(id, me.id()));
    }

    @PostMapping("/{id}/delete")
    public Object delete(@PathVariable String id, HttpServletRequest request) {
        SessionUser me = session.me(request);
        bus.handle(new DeleteLeague(id, me.id()));
        auditLog.record(AuditAction.LEAGUE_DELETED, "league:" + id, null, request);
        return Map.of("success", true);
    }

    @PostMapping("/{id}/kick/{memberId}")
    public Object kick(
        @PathVariable String id,
        @PathVariable String memberId,
        HttpServletRequest request
    ) {
        SessionUser me = session.me(request);
        return bus.handle(new KickMember(id, me.id(), memberId));
    }

    @GetMapping("/{id}")
    public LeagueDetailResponse detail(@PathVariable String id, HttpServletRequest request) {
        SessionUser me = session.me(request);
        // Ownership check: only active members may see league details + invite code.
        // Without this gate, any authenticated user could enumerate league IDs and
        // retrieve invite codes, enabling unauthorized joins (IDOR).
        boolean isMember = membershipRepository.findByLeagueAndUser(id, me.id())
            .filter(m -> "active".equals(m.status().value()))
            .isPresent();
        if (!isMember) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN,
                "No eres miembro de esta liga."
            );
        }
        LeagueSummaryView summary = leagueRepository.findSummary(id);
        summary.seasonFinished = seasonState.seasonFinished(id);
        List<MemberView> members = membershipRepository.findMembersForLeague(id);
        return new LeagueDetailResponse(summary, members, summary.inviteCode);
    }

    /**
     * Upload a custom crest image for a PLATINUM league. Only the league owner
     * may upload. Security pipeline mirrors the avatar upload in MeController:
     * content-type whitelist, magic-byte validation, EXIF rotation, ImageIO
     * re-encode, UUID filename.
     */
    @PostMapping("/{id}/crest-image")
    @org.springframework.transaction.annotation.Transactional
    public Object uploadCrestImage(
        @PathVariable String id,
        @RequestParam("file") MultipartFile file,
        HttpServletRequest request
    ) throws IOException {
        SessionUser me = session.me(request);
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Crest image file is required.");
        }
        if (file.getSize() > CREST_MAX_BYTES) {
            throw new IllegalArgumentException("Crest image exceeds the 5MB limit.");
        }

        // (1) Content-type whitelist.
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_IMAGE_TYPES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException(
                "Unsupported image type: " + contentType + ". Allowed: image/jpeg, image/png, image/webp."
            );
        }

        byte[] bytes = file.getBytes();

        // (2) Magic-number validation.
        if (!looksLikeImage(bytes)) {
            throw new IllegalArgumentException("File contents do not match a supported image format.");
        }

        // (3) Read EXIF orientation before decoding pixels.
        int exifOrientation = 1;
        try (ByteArrayInputStream exifIn = new ByteArrayInputStream(bytes)) {
            Metadata exifMeta = ImageMetadataReader.readMetadata(exifIn);
            ExifIFD0Directory dir = exifMeta.getFirstDirectoryOfType(ExifIFD0Directory.class);
            if (dir != null && dir.containsTag(ExifIFD0Directory.TAG_ORIENTATION)) {
                exifOrientation = dir.getInt(ExifIFD0Directory.TAG_ORIENTATION);
            }
        } catch (Exception ignored) { /* no EXIF -> default orientation */ }

        // (4) Re-encode through ImageIO to strip metadata.
        BufferedImage src;
        try (ByteArrayInputStream in = new ByteArrayInputStream(bytes)) {
            src = ImageIO.read(in);
        }
        if (src == null) {
            throw new IllegalArgumentException("Image could not be decoded.");
        }
        src = applyExifOrientation(src, exifOrientation);
        BufferedImage scaled = scaleToFit(src);

        // (5) Save with UUID filename.
        Path leaguesDir = Paths.get(uploadPath, "leagues").toAbsolutePath().normalize();
        Files.createDirectories(leaguesDir);
        String filename = id + "-" + UUID.randomUUID() + ".jpg";
        Path target = leaguesDir.resolve(filename);

        if (!target.startsWith(leaguesDir)) {
            throw new IllegalArgumentException("Invalid crest destination path.");
        }

        boolean written = ImageIO.write(scaled, "jpg", target.toFile());
        if (!written) {
            throw new IllegalStateException("Failed to write crest image JPEG.");
        }

        // (6) Update domain aggregate (owner + PLATINUM checks happen inside).
        String crestImageUrl = "/uploads/leagues/" + filename;
        League league = leagueRepository.find(id);
        league.updateCrestImage(me.id(), crestImageUrl);
        leagueRepository.save(league);

        auditLog.record(AuditAction.LEAGUE_CREST_IMAGE_UPDATED, "league:" + id, "url=" + crestImageUrl, request);
        return Map.of("success", true, "crestImageUrl", crestImageUrl);
    }

    // --- Image processing helpers (same pipeline as MeController avatar) ------

    private static boolean looksLikeImage(byte[] b) {
        if (b == null || b.length < 12) return false;
        // JPEG
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return true;
        // PNG
        if ((b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47
            && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) return true;
        // WebP
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
            && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return true;
        return false;
    }

    private static BufferedImage applyExifOrientation(BufferedImage img, int orientation) {
        if (orientation <= 1 || orientation > 8) return img;
        int w = img.getWidth();
        int h = img.getHeight();
        AffineTransform t = new AffineTransform();
        boolean swap = false;
        switch (orientation) {
            case 2 -> t.scale(-1, 1);
            case 3 -> { t.translate(w, h); t.rotate(Math.PI); }
            case 4 -> t.scale(1, -1);
            case 5 -> { t.rotate(Math.PI / 2); t.scale(1, -1); swap = true; }
            case 6 -> { t.translate(h, 0); t.rotate(Math.PI / 2); swap = true; }
            case 7 -> { t.scale(-1, 1); t.translate(-h, 0); t.rotate(Math.PI / 2); swap = true; }
            case 8 -> { t.translate(0, w); t.rotate(-Math.PI / 2); swap = true; }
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

    private static BufferedImage scaleToFit(BufferedImage src) {
        int w = src.getWidth();
        int h = src.getHeight();
        double scale = Math.min(1.0, (double) CREST_MAX_DIMENSION / Math.max(w, h));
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

    // --- Request DTOs ----------------------------------------------------------

    public record CreateLeagueRequest(
        @NotBlank String id,
        @NotBlank @Size(min = 3, max = 30) String name,
        @Size(min = 1, max = 4) String crestEmoji,
        @Size(min = 4, max = 9) String bannerColor,
        // Optional: WC (default) | PD (LaLiga) | CL (Champions). Validated in the aggregate.
        @Size(max = 16) String competitionCode,
        // Optional initial config; defaults to false ("configure later").
        Boolean coinsEnabled,
        // Optional season tramos for club leagues: 1 (none) | 3 | 4. Validated in the aggregate.
        Integer splits
    ) {}

    public record JoinLeagueRequest(
        @NotBlank @Size(min = 6, max = 6) String inviteCode
    ) {}

    public record RenameLeagueRequest(
        @NotBlank @Size(min = 3, max = 30) String name
    ) {}

    public record ReopenLeagueRequest(
        @NotBlank String scope,
        boolean reopened
    ) {}

    public record UpdateLeagueSettingsRequest(
        // Optional: leave null to keep the current value. Competition is immutable.
        Boolean coinsEnabled,
        // Optional season tramos: 1 (none) | 3 | 4. Pre-start only (handler-gated).
        Integer splits,
        // Optional CSV of allowed coin-spend power-ups (e.g. "sabotage,shield").
        // Null leaves it untouched; "" means none allowed. Editable any time.
        String allowedPurchases
    ) {}

    public record CustomizeLeagueRequest(
        @Size(min = 1, max = 4) String crestEmoji,
        @Size(min = 4, max = 9) String bannerColor,
        @Size(max = 80) String motto
    ) {}

    public record LeagueDetailResponse(
        LeagueSummaryView summary,
        List<MemberView> members,
        String inviteCode
    ) {}
}
