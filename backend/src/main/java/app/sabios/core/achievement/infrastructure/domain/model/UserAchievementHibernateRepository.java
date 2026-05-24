package app.sabios.core.achievement.infrastructure.domain.model;

import app.sabios.core.achievement.domain.model.UserAchievement;
import app.sabios.core.achievement.domain.model.UserAchievementRepository;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class UserAchievementHibernateRepository
        extends HibernateRepository<UserAchievement>
        implements UserAchievementRepository {

    public UserAchievementHibernateRepository() {
        super(UserAchievement.class);
    }

    @Override
    public List<UserAchievement> findByUserId(String userId) {
        return em.createQuery(
                "SELECT ua FROM UserAchievement ua WHERE ua.userId = :userId", UserAchievement.class)
            .setParameter("userId", userId)
            .getResultList();
    }

    @Override
    public Optional<UserAchievement> findByUserIdAndKey(String userId, String achievementKey) {
        return em.createQuery(
                "SELECT ua FROM UserAchievement ua WHERE ua.userId = :userId AND ua.achievementKey = :key",
                UserAchievement.class)
            .setParameter("userId", userId)
            .setParameter("key", achievementKey)
            .getResultStream()
            .findFirst();
    }

    @Override
    public boolean existsByUserIdAndKey(String userId, String achievementKey) {
        Long count = em.createQuery(
                "SELECT COUNT(ua) FROM UserAchievement ua WHERE ua.userId = :userId AND ua.achievementKey = :key",
                Long.class)
            .setParameter("userId", userId)
            .setParameter("key", achievementKey)
            .getSingleResult();
        return count > 0;
    }
}
