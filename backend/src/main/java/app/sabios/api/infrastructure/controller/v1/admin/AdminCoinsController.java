package app.sabios.api.infrastructure.controller.v1.admin;

import app.sabios.payment.application.query.CoinPackCatalog;
import app.sabios.payment.application.query.CoinPackView;
import app.sabios.payment.domain.command.ClearCoinPackPromo;
import app.sabios.payment.domain.command.SetCoinPackPromo;
import app.sabios.shared.ddd.CommandBus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Admin "Ofertas de SabiCoins" endpoints. Lets an admin quickly put a coin
 * pack on sale (e.g. drop the 9,99 € pack to 7,99 € before a big jornada) and
 * clear it afterwards. The granted coin amount is never affected — only the
 * displayed/charged price.
 */
@RestController
@RequestMapping("/api/v1/admin/coins")
@PreAuthorize("hasRole('ADMIN')")
public class AdminCoinsController {

    private final CommandBus bus;
    private final CoinPackCatalog catalog;

    public AdminCoinsController(CommandBus bus, CoinPackCatalog catalog) {
        this.bus = bus;
        this.catalog = catalog;
    }

    /** Each pack with its base price + current promo state. */
    @GetMapping("/packs")
    public List<Map<String, Object>> packs() {
        return catalog.all().stream().map(this::toView).toList();
    }

    /**
     * Put a pack on sale (or update its sale). Body:
     * {@code {salePriceEur, saleStripePriceId?, activeUntil?}}. Sets active=true.
     */
    @PostMapping("/packs/{pack}/promo")
    public Map<String, Object> setPromo(@PathVariable String pack, @RequestBody SetPromoRequest body) {
        BigDecimal salePrice = body.salePriceEur() == null ? null : BigDecimal.valueOf(body.salePriceEur());
        LocalDateTime until = parseUntil(body.activeUntil());
        bus.handle(new SetCoinPackPromo(pack, salePrice, body.saleStripePriceId(), until));
        return Map.of("success", true);
    }

    /** Clear (deactivate) the pack's sale, returning it to base price. */
    @PostMapping("/packs/{pack}/promo/clear")
    public Map<String, Object> clearPromo(@PathVariable String pack) {
        bus.handle(new ClearCoinPackPromo(pack));
        return Map.of("success", true);
    }

    private Map<String, Object> toView(CoinPackView p) {
        LinkedHashMap<String, Object> row = new LinkedHashMap<>();
        row.put("id", p.id());
        row.put("coins", p.coins());
        row.put("basePriceEur", p.basePriceEur());
        row.put("salePriceEur", p.salePriceEur());
        row.put("saleStripePriceId", p.saleStripePriceId());
        row.put("activeUntil", p.activeUntil());
        row.put("active", p.active());
        row.put("onSale", p.onSale());
        return row;
    }

    private LocalDateTime parseUntil(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            // Accept a plain ISO local datetime (e.g. "2026-06-20T18:00") from the
            // admin datetime-local input. Tolerate a trailing seconds component.
            return LocalDateTime.parse(raw);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Invalid activeUntil datetime: " + raw);
        }
    }

    /**
     * Body for setting a promo. {@code salePriceEur} is a plain number (e.g.
     * 7.99); {@code activeUntil} is an optional ISO local datetime string.
     */
    public record SetPromoRequest(Double salePriceEur, String saleStripePriceId, String activeUntil) {}
}
