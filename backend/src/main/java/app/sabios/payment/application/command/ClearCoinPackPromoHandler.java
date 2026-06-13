package app.sabios.payment.application.command;

import app.sabios.payment.domain.command.ClearCoinPackPromo;
import app.sabios.payment.domain.model.CoinPackPromoRepository;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

/**
 * Handler for {@link ClearCoinPackPromo}.
 *
 * <p>Deactivates the pack's promo row (returns it to base price). A no-op when
 * the pack has no promo row, so clearing twice is safe.</p>
 */
@Component
public class ClearCoinPackPromoHandler implements CommandHandler<ClearCoinPackPromo> {

    private final CoinPackPromoRepository repository;

    public ClearCoinPackPromoHandler(CoinPackPromoRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(ClearCoinPackPromo command) {
        String packId = command.packId() == null ? "" : command.packId().toLowerCase();
        repository.findBy(packId).ifPresent(promo -> {
            promo.deactivate();
            repository.save(promo);
        });
        return packId;
    }
}
