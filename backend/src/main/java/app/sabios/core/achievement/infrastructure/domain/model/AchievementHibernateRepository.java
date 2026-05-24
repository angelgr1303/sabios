package app.sabios.core.achievement.infrastructure.domain.model;

import app.sabios.core.achievement.domain.model.Achievement;
import app.sabios.core.achievement.domain.model.AchievementRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class AchievementHibernateRepository
        extends HibernateRepository<Achievement>
        implements AchievementRepository {

    public AchievementHibernateRepository() {
        super(Achievement.class);
    }

    @Override
    public List<Achievement> all() {
        return em.createQuery("SELECT a FROM Achievement a", Achievement.class)
            .getResultList();
    }

    @Override
    public Optional<Achievement> findByKey(String key) {
        return em.createQuery(
                "SELECT a FROM Achievement a WHERE a.key = :key", Achievement.class)
            .setParameter("key", key)
            .getResultStream()
            .findFirst();
    }
}
