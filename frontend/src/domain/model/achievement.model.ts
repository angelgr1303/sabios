export type AchievementTier = 'bronze' | 'silver' | 'gold';

export interface Achievement {
  key: string;
  name: string;
  description: string;
  icon: string;
  tier: AchievementTier;
  unlockedAt: string | null; // ISO date or null if locked
}
