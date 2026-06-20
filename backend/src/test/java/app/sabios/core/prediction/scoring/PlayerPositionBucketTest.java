package app.sabios.core.prediction.scoring;

import app.sabios.core.prediction.application.scoring.ScoringService;
import app.sabios.core.prediction.domain.scoring.PlayerPositionBucket;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for the canonical {@link PlayerPositionBucket} position → bucket
 * mapping (single source of truth, mirrored by the frontend).
 */
class PlayerPositionBucketTest {

    @Test
    void goalkeeper_strings_map_to_GK() {
        assertThat(PlayerPositionBucket.of("Goalkeeper")).isSameAs(PlayerPositionBucket.GK);
        assertThat(PlayerPositionBucket.of("goalkeeper")).isSameAs(PlayerPositionBucket.GK);
        assertThat(PlayerPositionBucket.of("Keeper")).isSameAs(PlayerPositionBucket.GK);
        assertThat(PlayerPositionBucket.of("GK").ruleKey()).isEqualTo(ScoringService.K_MATCH_SCORER_MID); // "GK" matches no token → MID
    }

    @Test
    void defender_strings_map_to_DEF() {
        assertThat(PlayerPositionBucket.of("Defence")).isSameAs(PlayerPositionBucket.DEF);
        assertThat(PlayerPositionBucket.of("Defender")).isSameAs(PlayerPositionBucket.DEF);
        assertThat(PlayerPositionBucket.of("Defensa")).isSameAs(PlayerPositionBucket.DEF);
        assertThat(PlayerPositionBucket.of("Centre-Back")).isSameAs(PlayerPositionBucket.DEF);
        assertThat(PlayerPositionBucket.of("Right-Back")).isSameAs(PlayerPositionBucket.DEF);
    }

    @Test
    void midfielder_strings_map_to_MID() {
        assertThat(PlayerPositionBucket.of("Midfield")).isSameAs(PlayerPositionBucket.MID);
        assertThat(PlayerPositionBucket.of("Central Midfield")).isSameAs(PlayerPositionBucket.MID);
        assertThat(PlayerPositionBucket.of("Mediocentro")).isSameAs(PlayerPositionBucket.MID);
    }

    @Test
    void forward_strings_map_to_FWD() {
        assertThat(PlayerPositionBucket.of("Offence")).isSameAs(PlayerPositionBucket.FWD);
        assertThat(PlayerPositionBucket.of("Forward")).isSameAs(PlayerPositionBucket.FWD);
        assertThat(PlayerPositionBucket.of("Left Winger")).isSameAs(PlayerPositionBucket.FWD);
        assertThat(PlayerPositionBucket.of("Striker")).isSameAs(PlayerPositionBucket.FWD);
        assertThat(PlayerPositionBucket.of("Centre-Forward")).isSameAs(PlayerPositionBucket.FWD);
        assertThat(PlayerPositionBucket.of("Delantero")).isSameAs(PlayerPositionBucket.FWD);
        assertThat(PlayerPositionBucket.of("Attacking Midfield")).isSameAs(PlayerPositionBucket.MID); // "midfield" wins before "attack"
    }

    @Test
    void unknown_null_blank_fall_back_to_MID() {
        assertThat(PlayerPositionBucket.of(null)).isSameAs(PlayerPositionBucket.MID);
        assertThat(PlayerPositionBucket.of("")).isSameAs(PlayerPositionBucket.MID);
        assertThat(PlayerPositionBucket.of("   ")).isSameAs(PlayerPositionBucket.MID);
        assertThat(PlayerPositionBucket.of("Unknown")).isSameAs(PlayerPositionBucket.MID);
    }

    @Test
    void each_bucket_points_to_its_rule_key() {
        assertThat(PlayerPositionBucket.GK.ruleKey()).isEqualTo(ScoringService.K_MATCH_SCORER_GK);
        assertThat(PlayerPositionBucket.DEF.ruleKey()).isEqualTo(ScoringService.K_MATCH_SCORER_DEF);
        assertThat(PlayerPositionBucket.MID.ruleKey()).isEqualTo(ScoringService.K_MATCH_SCORER_MID);
        assertThat(PlayerPositionBucket.FWD.ruleKey()).isEqualTo(ScoringService.K_MATCH_SCORER_FWD);
    }
}
