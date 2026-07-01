package app.sabios.core.wallet.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Raised when a user tries to cash in more rewarded videos than the daily cap
 * allows. Maps to HTTP 409 via the global exception handler — the client should
 * disable the "watch video" button until the next day.
 */
public class DailyVideoRewardCapReachedException extends DomainException {

    public DailyVideoRewardCapReachedException(int cap) {
        super("VIDEO_REWARD_CAP_REACHED",
            "Ya has conseguido todas las SabiCoins por vídeo de hoy. Vuelve mañana.");
    }
}
