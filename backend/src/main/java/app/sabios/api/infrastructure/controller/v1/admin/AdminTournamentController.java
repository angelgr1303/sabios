package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.ingestion.domain.command.SyncMatches;
import app.sabios.core.ingestion.domain.command.SyncScorers;
import app.sabios.core.ingestion.domain.command.SyncTeams;
import app.sabios.core.ingestion.domain.command.SyncTournament;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Admin operations on the tournament dataset.
 *
 * <p>{@code /sync-now/{code}} dispatches the ingestion command sequence for
 * the given competition (e.g. {@code WC}, {@code PD}). Use the no-arg form
 * to refresh WC specifically (back-compat).
 */
@RestController
@RequestMapping("/api/v1/admin/tournament")
@PreAuthorize("hasRole('ADMIN')")
public class AdminTournamentController {

    private final CommandBus bus;

    /**
     * Tracks the timestamp of the last successful manual sync — surfaced on
     * the admin Sync page so operators see whether the data-pull pipeline ran.
     * Static so it survives controller re-instantiation in dev hot-reload.
     */
    private static final AtomicReference<Instant> LAST_SYNC_AT = new AtomicReference<>();
    private static final AtomicReference<String> LAST_SYNC_CODE = new AtomicReference<>();

    public AdminTournamentController(CommandBus bus) {
        this.bus = bus;
    }

    @PostMapping("/sync-now")
    public Map<String, Object> syncWc() {
        return syncOne("WC");
    }

    @PostMapping("/sync-now/{code}")
    public Map<String, Object> syncOne(@PathVariable String code) {
        bus.handle(new SyncTournament(code));
        bus.handle(new SyncTeams(code));
        bus.handle(new SyncMatches(code));
        bus.handle(new SyncScorers(code));
        LAST_SYNC_AT.set(Instant.now());
        LAST_SYNC_CODE.set(code);
        return Map.of("success", true, "competitionCode", code, "syncedAt", LAST_SYNC_AT.get().toString());
    }

    /** Alias mandated by the admin spec. */
    @PostMapping("/sync")
    public Map<String, Object> sync() {
        return syncOne("WC");
    }

    @GetMapping("/sync-status")
    public Map<String, Object> status() {
        Instant at = LAST_SYNC_AT.get();
        return Map.of(
            "lastSyncAt", at != null ? at.toString() : "",
            "lastCompetitionCode", LAST_SYNC_CODE.get() != null ? LAST_SYNC_CODE.get() : ""
        );
    }
}
