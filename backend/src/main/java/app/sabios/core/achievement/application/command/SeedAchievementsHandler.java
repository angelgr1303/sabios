package app.sabios.core.achievement.application.command;

import app.sabios.core.achievement.domain.command.SeedAchievements;
import app.sabios.core.achievement.domain.model.Achievement;
import app.sabios.core.achievement.domain.model.AchievementRepository;
import app.sabios.core.achievement.domain.model.AchievementTier;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Seeds all achievement definitions. Idempotent — only inserts missing keys.
 */
@Component
public class SeedAchievementsHandler implements CommandHandler<SeedAchievements> {

    private final AchievementRepository repository;

    public SeedAchievementsHandler(AchievementRepository repository) {
        this.repository = repository;
    }

    @Override
    public Object handle(SeedAchievements command) {
        Map<String, AchievementDef> definitions = definitions();
        for (Map.Entry<String, AchievementDef> entry : definitions.entrySet()) {
            String key = entry.getKey();
            if (repository.findByKey(key).isEmpty()) {
                AchievementDef def = entry.getValue();
                Achievement achievement = new Achievement(
                    UUID.randomUUID().toString(),
                    key,
                    def.name,
                    def.description,
                    def.icon,
                    AchievementTier.of(def.tier)
                );
                repository.save(achievement);
            }
        }
        return null;
    }

    public static Map<String, AchievementDef> definitions() {
        Map<String, AchievementDef> defs = new LinkedHashMap<>();

        // Streaks
        defs.put("streak_3", new AchievementDef("Racha de 3", "Acertar 3 predicciones seguidas", "flame", AchievementTier.BRONZE));
        defs.put("streak_5", new AchievementDef("En racha", "Acertar 5 predicciones seguidas", "bonfire", AchievementTier.SILVER));
        defs.put("streak_10", new AchievementDef("Imparable", "Acertar 10 predicciones seguidas", "rocket", AchievementTier.GOLD));

        // First-time milestones
        defs.put("first_prediction", new AchievementDef("Primer sabio", "Colocar tu primera predicción", "bulb", AchievementTier.BRONZE));
        defs.put("first_exact_score", new AchievementDef("Resultado exacto", "Acertar un resultado exacto por primera vez", "checkmark-circle", AchievementTier.SILVER));
        defs.put("first_pichichi", new AchievementDef("Olfato goleador", "Acertar el Pichichi", "football", AchievementTier.GOLD));
        defs.put("first_tournament_winner", new AchievementDef("Vidente", "Acertar el campeón del Mundial", "trophy", AchievementTier.GOLD));
        defs.put("all_groups_predicted", new AchievementDef("Grupos completos", "Predecir todos los grupos", "grid", AchievementTier.BRONZE));
        defs.put("all_matches_predicted", new AchievementDef("Sin dejar uno", "Predecir todos los partidos disponibles", "list", AchievementTier.SILVER));

        // Ranking
        defs.put("top_3", new AchievementDef("Podio", "Llegar al top 3 de una liga", "podium", AchievementTier.SILVER));
        defs.put("league_leader", new AchievementDef("Líder", "Ser primero en una liga", "ribbon", AchievementTier.GOLD));
        defs.put("leader_3_matchdays", new AchievementDef("Dominador", "Mantener el liderato 3 jornadas seguidas", "star", AchievementTier.GOLD));

        return defs;
    }

    public record AchievementDef(String name, String description, String icon, String tier) {
    }
}
