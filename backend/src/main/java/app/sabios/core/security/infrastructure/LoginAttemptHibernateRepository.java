package app.sabios.core.security.infrastructure;

import app.sabios.core.security.domain.model.LoginAttempt;
import app.sabios.core.security.domain.model.LoginAttemptRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class LoginAttemptHibernateRepository
        extends HibernateRepository<LoginAttempt>
        implements LoginAttemptRepository {

    public LoginAttemptHibernateRepository() {
        super(LoginAttempt.class);
    }

    @Override
    public long countRecentFailedByEmail(String emailHash, LocalDateTime since) {
        Long count = em.createQuery(
                "SELECT COUNT(a) FROM LoginAttempt a " +
                "WHERE a.emailHash = :h AND a.successful = false AND a.attemptedAt >= :since",
                Long.class
            )
            .setParameter("h", emailHash)
            .setParameter("since", since)
            .getSingleResult();
        return count == null ? 0L : count;
    }

    @Override
    public long countRecentFailedByIp(String ip, LocalDateTime since) {
        if (ip == null || ip.isBlank()) return 0L;
        Long count = em.createQuery(
                "SELECT COUNT(a) FROM LoginAttempt a " +
                "WHERE a.ip = :ip AND a.successful = false AND a.attemptedAt >= :since",
                Long.class
            )
            .setParameter("ip", ip)
            .setParameter("since", since)
            .getSingleResult();
        return count == null ? 0L : count;
    }

    @Override
    @Transactional
    public int deleteOlderThan(LocalDateTime cutoff) {
        return em.createQuery("DELETE FROM LoginAttempt a WHERE a.attemptedAt < :cutoff")
            .setParameter("cutoff", cutoff)
            .executeUpdate();
    }
}
