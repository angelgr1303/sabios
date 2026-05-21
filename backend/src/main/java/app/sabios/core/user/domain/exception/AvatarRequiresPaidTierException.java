package app.sabios.core.user.domain.exception;

import app.sabios.shared.ddd.DomainException;

/**
 * Thrown when a user without any PRO or PLATINUM league attempts to upload
 * a custom avatar. Mapped to HTTP 402 Payment Required by
 * {@code GlobalExceptionHandler}.
 */
public class AvatarRequiresPaidTierException extends DomainException {

    public AvatarRequiresPaidTierException(String userId) {
        super("AVATAR_REQUIRES_PAID_TIER",
            "User " + userId + " must own at least one PRO or PLATINUM league to set a custom avatar.");
    }
}
