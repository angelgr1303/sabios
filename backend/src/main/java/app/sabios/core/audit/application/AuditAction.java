package app.sabios.core.audit.application;

/**
 * Canonical audit action codes.
 *
 * <p>Per skeleton rules, value objects use String constants — not Java enums.
 * The static methods are namespacing sugar so call sites read like
 * {@code AuditAction.LOGIN_SUCCESS} rather than passing a magic string.</p>
 */
public final class AuditAction {

    private AuditAction() {}

    public static final String LOGIN_SUCCESS                 = "LOGIN_SUCCESS";
    public static final String LOGIN_FAILURE                 = "LOGIN_FAILURE";
    public static final String LOGIN_LOCKED                  = "LOGIN_LOCKED";
    public static final String REGISTER                      = "REGISTER";
    public static final String PASSWORD_RESET_REQUESTED      = "PASSWORD_RESET_REQUESTED";
    public static final String PASSWORD_RESET_COMPLETED      = "PASSWORD_RESET_COMPLETED";
    public static final String USER_ANONYMIZED               = "USER_ANONYMIZED";
    public static final String AVATAR_UPDATED                = "AVATAR_UPDATED";
    public static final String LEAGUE_DELETED                = "LEAGUE_DELETED";
    public static final String LEAGUE_CREST_IMAGE_UPDATED   = "LEAGUE_CREST_IMAGE_UPDATED";
    public static final String LEAGUE_UPGRADED_PRO           = "LEAGUE_UPGRADED_PRO";
    public static final String LEAGUE_UPGRADED_PLATINUM      = "LEAGUE_UPGRADED_PLATINUM";
    public static final String STRIPE_WEBHOOK_RECEIVED       = "STRIPE_WEBHOOK_RECEIVED";
    public static final String STRIPE_CHECKOUT_COMPLETED     = "STRIPE_CHECKOUT_COMPLETED";
    public static final String REVENUECAT_WEBHOOK_RECEIVED   = "REVENUECAT_WEBHOOK_RECEIVED";
    public static final String REVENUECAT_TIER_UNATTRIBUTED  = "REVENUECAT_TIER_UNATTRIBUTED";
    public static final String REVENUECAT_TIER_UPGRADE_SKIPPED = "REVENUECAT_TIER_UPGRADE_SKIPPED";
    public static final String ADMIN_ROLE_GRANTED            = "ADMIN_ROLE_GRANTED";
    public static final String ADMIN_ROLE_REVOKED            = "ADMIN_ROLE_REVOKED";
    public static final String REFRESH_TOKEN_REUSE_DETECTED  = "REFRESH_TOKEN_REUSE_DETECTED";
    public static final String GOOGLE_LOGIN                 = "GOOGLE_LOGIN";
    public static final String GOOGLE_REGISTER              = "GOOGLE_REGISTER";
    public static final String APPLE_LOGIN                  = "APPLE_LOGIN";
    public static final String APPLE_REGISTER               = "APPLE_REGISTER";
}
