package app.sabios.core.wallet.domain.model.account;

import java.util.Optional;

/**
 * Domain-facing repository for {@link CoinAccount}. The Hibernate impl lives
 * in {@code infrastructure/domain/model/account/}.
 */
public interface CoinAccountRepository {

    CoinAccount save(CoinAccount account);

    Optional<CoinAccount> findBy(String userId);
}
