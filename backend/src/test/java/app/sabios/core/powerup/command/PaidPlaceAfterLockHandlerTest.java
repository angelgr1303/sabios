package app.sabios.core.powerup.command;

import app.sabios.core.powerup.application.PowerUpWindow;
import app.sabios.core.powerup.application.command.PaidPlaceAfterLockHandler;
import app.sabios.core.powerup.domain.command.PaidPlaceAfterLock;
import app.sabios.core.powerup.domain.model.PowerUpException;
import app.sabios.core.powerup.domain.model.PowerUpType;
import app.sabios.core.powerup.domain.model.PowerUpUsage;
import app.sabios.core.powerup.domain.model.PowerUpUsageRepository;
import app.sabios.core.powerup.infrastructure.config.PowerUpCostConfig;
import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.command.PlacePredictionHandlerTest;
import app.sabios.core.prediction.domain.command.PlacePrediction;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.payload.MatchExactPayload;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.wallet.application.LeagueCoinsState;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Behavioural tests for {@link PaidPlaceAfterLockHandler} (the paid "repesca":
 * PLACE a forgotten match pick into a locked jornada). Backed by lightweight fakes
 * — no Spring, no H2. The cross-context collaborators are mocked; the prediction
 * repo reuses the in-memory one from the prediction suite.
 */
class PaidPlaceAfterLockHandlerTest {

    private final PredictionPayloads payloads = new PredictionPayloads(new ObjectMapper());

    private static final String LEAGUE = "L1";
    private static final String USER = "u1";
    private static final String MATCH = "m1";

    @Test
    void records_paid_place_usage_when_jornada_locked_match_upcoming_and_slot_empty() {
        Fixture f = new Fixture().clubLeague().jornadaLocked().matchUpcoming();

        Object result = f.handler().handle(cmd(matchExactJson()));

        assertThat(f.usages.saved).hasSize(1);
        PowerUpUsage usage = f.usages.saved.get(0);
        assertThat(usage.type().isPaidPlace()).isTrue();
        assertThat(usage.placeType()).isEqualTo(PredictionType.MATCH_EXACT);
        assertThat(usage.placeMatchId()).isEqualTo(MATCH);
        // The mint id is carried as the (future) target prediction id + echoed back.
        assertThat(usage.targetPredictionId()).isEqualTo(((java.util.Map<?, ?>) result).get("predictionId"));
        assertThat(((java.util.Map<?, ?>) result).get("cost")).isEqualTo(60);
    }

    @Test
    void rejects_when_coins_disabled() {
        Fixture f = new Fixture().clubLeague().jornadaLocked().matchUpcoming();
        f.coinsEnabled = false;

        assertThatThrownBy(() -> f.handler().handle(cmd(matchExactJson())))
            .isInstanceOf(PowerUpException.class)
            .hasFieldOrPropertyWithValue("code", "POWERUP_COINS_DISABLED");
    }

    @Test
    void rejects_when_not_a_club_competition() {
        // World Cup: locks per match, no locked-jornada gap — repesca not offered.
        Fixture f = new Fixture().jornadaLocked().matchUpcoming(); // locksPerMatchday=false

        assertThatThrownBy(() -> f.handler().handle(cmd(matchExactJson())))
            .isInstanceOf(PowerUpException.class)
            .hasFieldOrPropertyWithValue("code", "POWERUP_NOT_CLUB_COMPETITION");
    }

    @Test
    void rejects_when_jornada_not_yet_locked() {
        // Free placement still open → place it for free, no coins.
        Fixture f = new Fixture().clubLeague().matchUpcoming(); // jornada NOT locked

        assertThatThrownBy(() -> f.handler().handle(cmd(matchExactJson())))
            .isInstanceOf(PowerUpException.class)
            .hasFieldOrPropertyWithValue("code", "POWERUP_JORNADA_NOT_LOCKED");
    }

    @Test
    void rejects_when_target_match_already_kicked_off() {
        Fixture f = new Fixture().clubLeague().jornadaLocked(); // match kicked off (default)

        assertThatThrownBy(() -> f.handler().handle(cmd(matchExactJson())))
            .isInstanceOf(PowerUpException.class)
            .hasFieldOrPropertyWithValue("code", "POWERUP_WINDOW_CLOSED");
    }

    @Test
    void rejects_when_a_pick_already_exists_in_the_slot() {
        Fixture f = new Fixture().clubLeague().jornadaLocked().matchUpcoming();
        // Seed an existing match_exact for this user/match → repick flow owns it.
        f.predictions.save(new Prediction(new PlacePrediction(
            "existing", USER, LEAGUE, PredictionType.MATCH_EXACT, MATCH, matchExactJson(), false)));

        assertThatThrownBy(() -> f.handler().handle(cmd(matchExactJson())))
            .isInstanceOf(PowerUpException.class)
            .hasFieldOrPropertyWithValue("code", "POWERUP_ALREADY_PLACED");
    }

    @Test
    void rejects_a_non_match_level_type() {
        Fixture f = new Fixture().clubLeague().jornadaLocked().matchUpcoming();

        PaidPlaceAfterLock bad = new PaidPlaceAfterLock(
            "pu1", USER, LEAGUE, MATCH, PredictionType.LEAGUE_WINNER, "{\"teamId\":\"t1\"}");

        assertThatThrownBy(() -> f.handler().handle(bad))
            .isInstanceOf(PowerUpException.class)
            .hasFieldOrPropertyWithValue("code", "POWERUP_WRONG_TYPE");
    }

    @Test
    void rejects_an_unparseable_payload() {
        Fixture f = new Fixture().clubLeague().jornadaLocked().matchUpcoming();

        assertThatThrownBy(() -> f.handler().handle(cmd("{not valid json")))
            .isInstanceOf(PowerUpException.class)
            .hasFieldOrPropertyWithValue("code", "POWERUP_INVALID_PAYLOAD");
    }

    // --- helpers ---------------------------------------------------------------

    private PaidPlaceAfterLock cmd(String payloadJson) {
        return new PaidPlaceAfterLock("pu1", USER, LEAGUE, MATCH, PredictionType.MATCH_EXACT, payloadJson);
    }

    private String matchExactJson() {
        return payloads.serialize(new MatchExactPayload(MATCH, 2, 1));
    }

    /** Mutable test fixture wiring the mocked collaborators + real window helper. */
    private final class Fixture {
        final PlacePredictionHandlerTest.InMemoryRepo predictions = new PlacePredictionHandlerTest.InMemoryRepo();
        final FakeUsageRepo usages = new FakeUsageRepo();
        final LeagueCompetition competition = Mockito.mock(LeagueCompetition.class);
        final MatchRepository matches = Mockito.mock(MatchRepository.class);
        final Match match = Mockito.mock(Match.class);
        final PowerUpWindow window = Mockito.mock(PowerUpWindow.class);
        final PowerUpCostConfig costs = Mockito.mock(PowerUpCostConfig.class);

        boolean coinsEnabled = true;
        boolean locksPerMatchday = false;
        boolean jornadaLocked = false;
        boolean matchKickedOff = true;

        Fixture() {
            Mockito.when(competition.format(Mockito.anyString())).thenReturn("league");
            Mockito.when(matches.findBy(MATCH)).thenReturn(Optional.of(match));
            Mockito.when(costs.repick()).thenReturn(60);
        }

        Fixture clubLeague() { this.locksPerMatchday = true; return this; }
        Fixture jornadaLocked() { this.jornadaLocked = true; return this; }
        Fixture matchUpcoming() { this.matchKickedOff = false; return this; }

        PaidPlaceAfterLockHandler handler() {
            LeagueCoinsState coins = Mockito.mock(LeagueCoinsState.class);
            Mockito.when(coins.coinsEnabled(Mockito.anyString())).thenReturn(coinsEnabled);
            app.sabios.core.powerup.application.LeaguePurchaseConfig purchaseConfig =
                Mockito.mock(app.sabios.core.powerup.application.LeaguePurchaseConfig.class);
            Mockito.when(purchaseConfig.isAllowed(Mockito.anyString(), Mockito.anyString())).thenReturn(true);
            Mockito.when(competition.locksPerMatchday(Mockito.anyString())).thenReturn(locksPerMatchday);
            Mockito.when(window.jornadaLocked(Mockito.anyString(), Mockito.any())).thenReturn(jornadaLocked);
            Mockito.when(window.matchKickedOff(Mockito.any(Match.class))).thenReturn(matchKickedOff);
            return new PaidPlaceAfterLockHandler(
                predictions, matches, usages, coins, purchaseConfig, competition, window, costs, payloads);
        }
    }

    /** Minimal in-memory {@link PowerUpUsageRepository}: only save is exercised here. */
    static final class FakeUsageRepo implements PowerUpUsageRepository {
        final java.util.List<PowerUpUsage> saved = new java.util.ArrayList<>();

        @Override public PowerUpUsage save(PowerUpUsage usage) { saved.add(usage); return usage; }
        @Override public PowerUpUsage find(String id) { return findBy(id).orElseThrow(); }
        @Override public Optional<PowerUpUsage> findBy(String id) {
            return saved.stream().filter(u -> u.id().equals(id)).findFirst();
        }
        @Override public Optional<PowerUpUsage> findAppliedSabotage(String t) { return Optional.empty(); }
        @Override public boolean hasActiveShield(String u, String t) { return false; }
        @Override public java.util.List<PowerUpUsage> findActiveShieldsForPredictions(java.util.List<String> ids) { return java.util.List.of(); }
        @Override public java.util.List<PowerUpUsage> findAppliedSabotagesForPredictions(java.util.List<String> ids) { return java.util.List.of(); }
        @Override public long countSabotageByActorForTargets(String a, String l, java.util.List<String> ids) { return 0; }
        @Override public boolean hasAppliedDoubleOrNothing(String t) { return false; }
        @Override public java.util.List<PowerUpUsage> findAppliedSpiesByActor(String a, java.util.List<String> ids) { return java.util.List.of(); }
        @Override public boolean hasSpyByActor(String a, String t) { return false; }
        @Override public java.util.List<PowerUpUsage> findAppliedByActorForPredictions(String a, java.util.List<String> ids) { return java.util.List.of(); }
    }
}
