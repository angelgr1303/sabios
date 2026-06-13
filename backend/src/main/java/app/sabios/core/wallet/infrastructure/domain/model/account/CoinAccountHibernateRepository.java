package app.sabios.core.wallet.infrastructure.domain.model.account;

import app.sabios.core.wallet.domain.model.account.CoinAccount;
import app.sabios.core.wallet.domain.model.account.CoinAccountRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.Optional;

/**
 * Hibernate implementation of {@link CoinAccountRepository}.
 */
@Service
public class CoinAccountHibernateRepository
    extends HibernateRepository<CoinAccount>
    implements CoinAccountRepository {

    public CoinAccountHibernateRepository() {
        super(CoinAccount.class);
    }
}
