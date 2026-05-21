package app.sabios.core.user.infrastructure;

import app.sabios.core.user.domain.model.EmailVerificationToken;
import app.sabios.core.user.domain.model.EmailVerificationTokenRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class EmailVerificationTokenHibernateRepository
        extends HibernateRepository<EmailVerificationToken>
        implements EmailVerificationTokenRepository {

    public EmailVerificationTokenHibernateRepository() {
        super(EmailVerificationToken.class);
    }

    @Override
    public Optional<EmailVerificationToken> findByToken(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        return em.createQuery(
                "SELECT t FROM EmailVerificationToken t WHERE t.token = :tok",
                EmailVerificationToken.class)
            .setParameter("tok", token)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Override
    public Optional<EmailVerificationToken> findLatestForUser(String userId) {
        if (userId == null) return Optional.empty();
        return em.createQuery(
                "SELECT t FROM EmailVerificationToken t WHERE t.userId = :uid ORDER BY t.createdAt DESC",
                EmailVerificationToken.class)
            .setParameter("uid", userId)
            .setMaxResults(1)
            .getResultList()
            .stream()
            .findFirst();
    }
}
