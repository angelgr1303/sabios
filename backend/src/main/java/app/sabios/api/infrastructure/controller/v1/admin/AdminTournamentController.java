package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.ingestion.domain.command.SyncMatches;
import app.sabios.core.ingestion.domain.command.SyncScorers;
import app.sabios.core.ingestion.domain.command.SyncTeams;
import app.sabios.core.ingestion.domain.command.SyncTournament;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Admin operations on the tournament dataset.
 *
 * <p>{@code /sync-now} dispatches the ingestion command sequence directly
 * through the {@link CommandBus} — each handler runs in its own
 * {@code REQUIRES_NEW} transaction so a failure mid-sequence does not roll
 * back already-saved entities.
 */
@RestController
@RequestMapping("/api/v1/admin/tournament")
public class AdminTournamentController {

    private final CommandBus bus;

    public AdminTournamentController(CommandBus bus) {
        this.bus = bus;
    }

    @PostMapping("/sync-now")
    public Map<String, Object> syncNow() {
        bus.handle(new SyncTournament());
        bus.handle(new SyncTeams());
        bus.handle(new SyncMatches());
        bus.handle(new SyncScorers());
        return Map.of("success", true);
    }
}
