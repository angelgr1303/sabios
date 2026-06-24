package app.sabios.core.powerup.domain.model;

import app.sabios.shared.ddd.DomainException;

/**
 * Business-rule violations for the power-up context (coins disabled, wrong lock
 * window, cap reached, shielded victim, ownership). Each carries a stable code
 * the frontend can switch on.
 */
public class PowerUpException extends DomainException {

    private PowerUpException(String code, String message) {
        super(code, message);
    }

    public static PowerUpException coinsDisabled() {
        return new PowerUpException("POWERUP_COINS_DISABLED",
            "Esta liga no tiene los SabiCoins activados.");
    }

    public static PowerUpException purchaseNotAllowed(String type) {
        return new PowerUpException("POWERUP_PURCHASE_NOT_ALLOWED",
            "El administrador de la liga ha desactivado este power-up.");
    }

    public static PowerUpException windowClosed() {
        return new PowerUpException("POWERUP_WINDOW_CLOSED",
            "No puedes usar este power-up todavía o el resultado ya está cerrado.");
    }

    public static PowerUpException alreadyScored() {
        return new PowerUpException("POWERUP_ALREADY_SCORED",
            "La predicción ya se ha puntuado; no se puede modificar.");
    }

    public static PowerUpException notOwned() {
        return new PowerUpException("POWERUP_NOT_OWNED",
            "Esta predicción no es tuya.");
    }

    public static PowerUpException cannotTargetSelf() {
        return new PowerUpException("POWERUP_CANNOT_TARGET_SELF",
            "No puedes sabotearte a ti mismo.");
    }

    public static PowerUpException victimShielded() {
        return new PowerUpException("POWERUP_VICTIM_SHIELDED",
            "Esta predicción está protegida con un escudo.");
    }

    public static PowerUpException alreadySabotaged() {
        return new PowerUpException("POWERUP_ALREADY_SABOTAGED",
            "Esta predicción ya ha sido cambiada por otro jugador.");
    }

    public static PowerUpException capReached(int cap) {
        return new PowerUpException("POWERUP_CAP_REACHED",
            "Has alcanzado el límite de sabotajes de esta jornada (" + cap + ").");
    }

    public static PowerUpException wrongType() {
        return new PowerUpException("POWERUP_WRONG_TYPE",
            "Este power-up no se puede aplicar a esta predicción.");
    }

    public static PowerUpException alreadyDoubled() {
        return new PowerUpException("POWERUP_ALREADY_DOUBLED",
            "Ya has activado el doble-o-nada en esta predicción.");
    }

    public static PowerUpException alreadySpied() {
        return new PowerUpException("POWERUP_ALREADY_SPIED",
            "Ya has espiado esta predicción.");
    }

    public static PowerUpException notClubCompetition() {
        return new PowerUpException("POWERUP_NOT_CLUB_COMPETITION",
            "La repesca solo está disponible en ligas de clubes (LaLiga / Champions).");
    }

    public static PowerUpException jornadaNotLocked() {
        return new PowerUpException("POWERUP_JORNADA_NOT_LOCKED",
            "La jornada aún no está cerrada; coloca tu predicción gratis.");
    }

    public static PowerUpException alreadyPlaced() {
        return new PowerUpException("POWERUP_ALREADY_PLACED",
            "Ya tienes una predicción de este tipo para este partido.");
    }

    public static PowerUpException invalidPayload() {
        return new PowerUpException("POWERUP_INVALID_PAYLOAD",
            "La predicción no es válida.");
    }
}
