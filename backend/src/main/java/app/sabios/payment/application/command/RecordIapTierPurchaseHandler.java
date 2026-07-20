package app.sabios.payment.application.command;

import app.sabios.core.audit.application.AuditAction;
import app.sabios.core.audit.application.AuditLog;
import app.sabios.core.league.application.LeagueSeasonState;
import app.sabios.core.league.domain.model.League;
import app.sabios.core.league.domain.model.LeagueRepository;
import app.sabios.core.league.domain.model.LeagueTier;
import app.sabios.payment.domain.command.RecordIapTierPurchase;
import app.sabios.payment.domain.model.IapTierPurchase;
import app.sabios.payment.domain.model.IapTierPurchaseRepository;
import app.sabios.payment.domain.model.IapTierPurchaseStatus;
import app.sabios.shared.ddd.CommandHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Handler for {@link RecordIapTierPurchase}.
 *
 * <p>Idempotent by {@code transactionId}: a redelivered webhook for an
 * already-recorded purchase is a silent no-op (plus the DB unique constraint
 * as race backstop). Otherwise the purchase is ALWAYS recorded — the status
 * captures whether the upgrade could be applied:</p>
 * <ul>
 *   <li>{@code applied} — the aggregate publishes the same
 *       {@code EntitlementUpgradedToPro} the Stripe path emits, so the
 *       entitlement + league upgrade chain runs unchanged.</li>
 *   <li>{@code skipped_*} — league archived / tier already active / league id
 *       unknown. The user PAID: logged loudly + audited for manual review,
 *       never thrown (throwing would 500 the webhook and retries can't fix it).</li>
 * </ul>
 */
@Component
public class RecordIapTierPurchaseHandler implements CommandHandler<RecordIapTierPurchase> {

    private static final Logger log = LoggerFactory.getLogger(RecordIapTierPurchaseHandler.class);

    private final IapTierPurchaseRepository repository;
    private final LeagueRepository leagues;
    private final LeagueSeasonState seasonState;
    private final AuditLog auditLog;

    public RecordIapTierPurchaseHandler(
        IapTierPurchaseRepository repository,
        LeagueRepository leagues,
        LeagueSeasonState seasonState,
        AuditLog auditLog
    ) {
        this.repository = repository;
        this.leagues = leagues;
        this.seasonState = seasonState;
        this.auditLog = auditLog;
    }

    @Override
    public Object handle(RecordIapTierPurchase command) {
        if (repository.existsByTransactionId(command.transactionId())) {
            log.info("[revenuecat] tier purchase tx={} already recorded — idempotent no-op", command.transactionId());
            return null;
        }

        IapTierPurchaseStatus status = resolveStatus(command);
        IapTierPurchase purchase = new IapTierPurchase(command, status);
        repository.save(purchase);

        if (!status.isApplied()) {
            // Money already collected but the upgrade could not be applied:
            // surface for manual reconciliation, exactly like unattributable coins.
            log.error("[revenuecat] tier purchase NOT applied (status={}) -- league={}, tier={}, userId={}, tx={}",
                status.value(), command.leagueId(), command.tier(), command.userId(), command.transactionId());
            auditLog.recordAs(null, AuditAction.REVENUECAT_TIER_UPGRADE_SKIPPED,
                "league:" + command.leagueId(),
                "status=" + status.value() + " tier=" + command.tier()
                    + " userId=" + command.userId() + " tx=" + command.transactionId(), null);
        } else {
            log.info("[revenuecat] tier purchase applied -- league={}, tier={}, userId={}, tx={}, env={}",
                command.leagueId(), command.tier(), command.userId(), command.transactionId(), command.environment());
        }
        return null;
    }

    /** Guards mirrored from the Stripe path ({@code CreateCheckoutSessionHandler} blocks archived leagues up-front). */
    private IapTierPurchaseStatus resolveStatus(RecordIapTierPurchase command) {
        Optional<League> league = leagues.findBy(command.leagueId());
        if (league.isEmpty()) {
            return IapTierPurchaseStatus.skippedUnknownLeague();
        }
        if (seasonState.seasonFinished(league.get())) {
            return IapTierPurchaseStatus.skippedArchived();
        }
        LeagueTier current = league.get().tier();
        LeagueTier purchased = LeagueTier.paidOrPro(command.tier());
        // Also skip a PRO purchase on a PLATINUM league: applying it would
        // DOWNGRADE the league (League.upgradeToPro sets the tier verbatim).
        if (current.equals(purchased) || current.isPlatinum()) {
            return IapTierPurchaseStatus.skippedAlreadyTier();
        }
        return IapTierPurchaseStatus.applied();
    }
}
