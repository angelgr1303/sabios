package app.sabios.core.powerup.application.command;

import app.sabios.core.powerup.application.LeaguePurchaseConfig;
import app.sabios.core.powerup.application.PowerUpWindow;
import app.sabios.core.powerup.domain.command.PaidPlaceAfterLock;
import app.sabios.core.powerup.domain.model.PowerUpException;
import app.sabios.core.powerup.domain.model.PowerUpType;
import app.sabios.core.powerup.domain.model.PowerUpUsage;
import app.sabios.core.powerup.domain.model.PowerUpUsageRepository;
import app.sabios.core.powerup.infrastructure.config.PowerUpCostConfig;
import app.sabios.core.prediction.application.LeagueCompetition;
import app.sabios.core.prediction.application.payload.PredictionPayloads;
import app.sabios.core.prediction.domain.model.Prediction;
import app.sabios.core.prediction.domain.model.PredictionRepository;
import app.sabios.core.prediction.domain.model.PredictionType;
import app.sabios.core.prediction.domain.service.PredictionTypeCatalog;
import app.sabios.core.tournament.domain.model.match.Match;
import app.sabios.core.tournament.domain.model.match.MatchRepository;
import app.sabios.core.wallet.application.LeagueCoinsState;
import app.sabios.shared.ddd.CommandHandler;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Validates and records a {@code paid_place} power-up — the repesca: the actor
 * PLACES a match-level pick they forgot, INTO a LOCKED jornada, paying coins,
 * provided that specific match has not kicked off yet. Coins are debited and the
 * new (locked) prediction is created AFTER_COMMIT.
 *
 * <p>This is the create-if-absent sibling of {@link RepickAfterLockHandler}: that
 * one CHANGES an existing pick before its match starts; this one CREATES a pick in
 * an empty slot. If a pick already exists in the slot, the repick "change" flow is
 * the right path and this throws {@link PowerUpException#alreadyPlaced()}.</p>
 *
 * <p>Validation: coins enabled; the league is a club competition (PD/CL, which
 * lock per jornada); the type is one of the four match-level types AND offered by
 * the competition format; the match exists, belongs to a jornada that is LOCKED
 * (free placement closed) yet has NOT kicked off; the slot is empty; and the
 * payload deserializes cleanly (scoring-poison hardening). Tier gating
 * (cards/mvp/scorer = PLATINUM) is enforced by the client picker, mirroring normal
 * placement which is also tier-gated client-side.</p>
 */
@Component
public class PaidPlaceAfterLockHandler implements CommandHandler<PaidPlaceAfterLock> {

    private static final Set<String> MATCH_LEVEL_TYPES =
        Set.of(PredictionType.MATCH_EXACT, PredictionType.MATCH_CARDS,
               PredictionType.MATCH_MVP, PredictionType.MATCH_SCORER,
               PredictionType.MATCH_ASSISTER);

    private final PredictionRepository predictions;
    private final MatchRepository matches;
    private final PowerUpUsageRepository usages;
    private final LeagueCoinsState leagueCoins;
    private final LeaguePurchaseConfig purchaseConfig;
    private final LeagueCompetition competition;
    private final PowerUpWindow window;
    private final PowerUpCostConfig costs;
    private final PredictionPayloads payloads;

    public PaidPlaceAfterLockHandler(PredictionRepository predictions,
                                     MatchRepository matches,
                                     PowerUpUsageRepository usages,
                                     LeagueCoinsState leagueCoins,
                                     LeaguePurchaseConfig purchaseConfig,
                                     LeagueCompetition competition,
                                     PowerUpWindow window,
                                     PowerUpCostConfig costs,
                                     PredictionPayloads payloads) {
        this.predictions = predictions;
        this.matches = matches;
        this.usages = usages;
        this.leagueCoins = leagueCoins;
        this.purchaseConfig = purchaseConfig;
        this.competition = competition;
        this.window = window;
        this.costs = costs;
        this.payloads = payloads;
    }

    @Override
    public Object handle(PaidPlaceAfterLock command) {
        if (!leagueCoins.coinsEnabled(command.leagueId())) {
            throw PowerUpException.coinsDisabled();
        }
        if (!purchaseConfig.isAllowed(command.leagueId(), PowerUpType.PAID_PLACE)) {
            throw PowerUpException.purchaseNotAllowed(PowerUpType.PAID_PLACE);
        }

        // The repesca only exists for the club competitions whose WHOLE jornada
        // locks at once — that's the gap it fills. The World Cup locks per match,
        // so there is no "locked jornada with an upcoming match" to rescue.
        if (!competition.locksPerMatchday(command.leagueId())) {
            throw PowerUpException.notClubCompetition();
        }

        // Only the four match-level types can be placed this way, AND the type must
        // be offered by this competition format (mirrors PlacePredictionHandler).
        if (!MATCH_LEVEL_TYPES.contains(command.type())
            || !PredictionTypeCatalog.isAllowed(competition.format(command.leagueId()), command.type())) {
            throw PowerUpException.wrongType();
        }

        Match match = matches.findBy(command.matchId()).orElse(null);
        if (match == null) {
            throw PowerUpException.wrongType();
        }

        // Window: the jornada must be LOCKED (free placement already closed) — else
        // the user should just place it for free — AND the target match must NOT
        // have kicked off yet (hard deadline for any coin action on this match).
        if (!window.jornadaLocked(command.leagueId(), match)) {
            throw PowerUpException.jornadaNotLocked();
        }
        if (window.matchKickedOff(match)) {
            throw PowerUpException.windowClosed();
        }

        // Empty-slot invariant: paid-place CREATES; if a pick already exists, the
        // repick "change" flow is the correct (and already-offered) path.
        Optional<Prediction> existing = predictions.findByUserLeagueTypeTarget(
            command.userId(), command.leagueId(), command.type(), command.matchId()
        );
        if (existing.isPresent()) {
            throw PowerUpException.alreadyPlaced();
        }

        // Scoring-poison hardening: a paid bypass must not let a crafted payload
        // (e.g. an out-of-range match_exact) through. Reject anything that doesn't
        // deserialize into its typed payload.
        try {
            payloads.deserialize(command.payloadJson(), PredictionType.of(command.type()));
        } catch (RuntimeException e) {
            throw PowerUpException.invalidPayload();
        }

        // Mint the new prediction id now and carry it on the usage so the
        // AFTER_COMMIT listener creates exactly this aggregate, idempotently.
        String newPredictionId = UUID.randomUUID().toString();
        PowerUpUsage usage = PowerUpUsage.paidPlace(
            command.id(),
            command.userId(),
            command.leagueId(),
            newPredictionId,
            command.type(),
            command.matchId(),
            command.payloadJson()
        );
        usages.save(usage);

        return Map.of("id", usage.id(), "predictionId", newPredictionId, "cost", costs.repick());
    }
}
