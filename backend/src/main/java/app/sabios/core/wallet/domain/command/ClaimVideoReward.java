package app.sabios.core.wallet.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Claim the SabiCoins reward for watching a rewarded video ad.
 *
 * <p>The client only signals that the AdMob reward event fired; the credited
 * amount and the per-day cap are decided server-side (see
 * {@code ClaimVideoRewardHandler}). Limited to a fixed number of claims per user
 * per calendar day (app timezone) so ad rewards never cannibalize pack sales.</p>
 */
public record ClaimVideoReward(String userId) implements Command {
}
