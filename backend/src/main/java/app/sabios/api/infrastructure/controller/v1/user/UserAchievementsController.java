package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.achievement.application.query.UserAchievementView;
import app.sabios.core.achievement.domain.model.Achievement;
import app.sabios.core.achievement.domain.model.AchievementRepository;
import app.sabios.core.achievement.domain.model.UserAchievement;
import app.sabios.core.achievement.domain.model.UserAchievementRepository;
import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Returns all achievements with their unlock status for the current user.
 */
@RestController
@RequestMapping("/api/v1/user/me/achievements")
public class UserAchievementsController {

    private final AchievementRepository achievementRepository;
    private final UserAchievementRepository userAchievementRepository;
    private final Session session;

    public UserAchievementsController(
        AchievementRepository achievementRepository,
        UserAchievementRepository userAchievementRepository,
        Session session
    ) {
        this.achievementRepository = achievementRepository;
        this.userAchievementRepository = userAchievementRepository;
        this.session = session;
    }

    @GetMapping
    public List<UserAchievementView> getAchievements(HttpServletRequest request) {
        SessionUser me = session.me(request);

        List<Achievement> all = achievementRepository.all();
        Map<String, UserAchievement> unlocked = userAchievementRepository.findByUserId(me.id())
            .stream()
            .collect(Collectors.toMap(UserAchievement::achievementKey, ua -> ua));

        return all.stream()
            .map(a -> {
                UserAchievement ua = unlocked.get(a.key());
                return new UserAchievementView(
                    a.key(),
                    a.name(),
                    a.description(),
                    a.icon(),
                    a.tier().value(),
                    ua != null ? ua.unlockedAt() : null
                );
            })
            .toList();
    }
}
