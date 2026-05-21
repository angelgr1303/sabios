package app.sabios.core.security.infrastructure;

import app.sabios.core.security.domain.model.RefreshToken;
import app.sabios.core.security.domain.model.RefreshTokenRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
public class RefreshTokenHibernateRepository
        extends HibernateRepository<RefreshToken>
        implements RefreshTokenRepository {

    public RefreshTokenHibernateRepository() {
        super(RefreshToken.class);
    }

    @Override
    public Optional<RefreshToken> findByHash(String tokenHash) {
        if (tokenHash == null || tokenHash.isBlank()) return Optional.empty();
        return em.createQuery(
                "SELECT t FROM RefreshToken t WHERE t.tokenHash = :h",
                RefreshToken.class
            )
            .setParameter("h", tokenHash)
            .getResultList()
            .stream()
            .findFirst();
    }

    @Override
    @Transactional
    public int revokeAllForUser(String userId) {
        return em.createQuery(
                "UPDATE RefreshToken t SET t.revokedAt = :now " +
                "WHERE t.userId = :uid AND t.revokedAt IS NULL"
            )
            .setParameter("now", LocalDateTime.now())
            .setParameter("uid", userId)
            .executeUpdate();
    }
}
