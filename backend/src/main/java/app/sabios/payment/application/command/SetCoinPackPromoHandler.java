package app.sabios.payment.application.command;

import app.sabios.payment.domain.command.SetCoinPackPromo;
import app.sabios.payment.domain.model.CoinPackPromo;
import app.sabios.payment.domain.model.CoinPackPromoRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * Handler for {@link SetCoinPackPromo}.
 *
 * <p>Upserts the promo row keyed by pack id and turns it active. If a row
 * already exists (the pack was previously on sale or staged), it is updated in
 * place so we keep one row per pack.</p>
 */
@Component
public class SetCoinPackPromoHandler implements CommandHandler<SetCoinPackPromo> {

    private static final Set<String> VALID_PACKS = Set.of("small", "medium", "large");

    private final CoinPackPromoRepository repository;

    public SetCoinPackPromoHandler(CoinPackPromoRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(SetCoinPackPromo command) {
        String packId = command.packId() == null ? "" : command.packId().toLowerCase();
        if (!VALID_PACKS.contains(packId)) {
            throw new IllegalArgumentException("Unknown coin pack: " + command.packId());
        }
        if (command.salePriceEur() == null || command.salePriceEur().signum() <= 0) {
            throw new IllegalArgumentException("Sale price must be greater than 0.");
        }

        CoinPackPromo promo = repository.findBy(packId)
            .map(existing -> {
                existing.update(command.salePriceEur(), command.saleStripePriceId(),
                    command.activeUntil(), true);
                return existing;
            })
            .orElseGet(() -> new CoinPackPromo(packId, command.salePriceEur(),
                command.saleStripePriceId(), command.activeUntil(), true));

        repository.save(promo);
        return packId;
    }
}
