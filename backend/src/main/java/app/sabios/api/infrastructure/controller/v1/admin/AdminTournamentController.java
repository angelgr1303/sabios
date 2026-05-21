package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.core.ingestion.domain.command.SyncMatches;
import app.sabios.core.ingestion.domain.command.SyncScorers;
import app.sabios.core.ingestion.domain.command.SyncTeams;
import app.sabios.core.ingestion.domain.command.SyncTournament;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Admin operations on the tournament dataset.
 *
 * <p>{@code /sync-now/{code}} dispatches the ingestion command sequence for
 * the given competition (e.g. {@code WC}, {@code PD}). Use the no-arg form
 * to refresh WC specifically (back-compat).
 */
@RestController
@RequestMapping("/api/v1/admin/tournament")
public class AdminTournamentController {

    private final CommandBus bus;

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
        return Map.of("success", true, "competitionCode", code);
    }
}
