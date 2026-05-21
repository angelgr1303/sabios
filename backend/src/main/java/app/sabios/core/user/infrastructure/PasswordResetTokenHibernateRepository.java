package app.sabios.core.user.infrastructure;

import app.sabios.core.user.domain.model.PasswordResetToken;
import app.sabios.core.user.domain.model.PasswordResetTokenRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class PasswordResetTokenHibernateRepository
        extends HibernateRepository<PasswordResetToken>
        implements PasswordResetTokenRepository {

    public PasswordResetTokenHibernateRepository() {
        super(PasswordResetToken.class);
    }

    @Override
    public Optional<PasswordResetToken> findByToken(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        return em.createQuery(
                "SELECT t FROM PasswordResetToken t WHERE t.token = :tok",
                PasswordResetToken.class)
            .setParameter("tok", token)
            .getResultList()
            .stream()
            .findFirst();
    }
}
