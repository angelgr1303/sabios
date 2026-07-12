package app.sabios.api.infrastructure.exception;

import app.sabios.core.user.domain.exception.AccountTemporarilyLockedException;
import app.sabios.core.league.domain.exception.LeagueRequiresPlatinumException;
import app.sabios.core.user.domain.exception.AvatarRequiresPaidTierException;
import app.sabios.core.user.domain.exception.EmailNotVerifiedException;
import app.sabios.core.user.domain.exception.GoogleAccountHasNoPasswordException;
import app.sabios.core.user.domain.exception.InvalidCredentialsException;
import app.sabios.core.user.domain.exception.AppleEmailUnavailableException;
import app.sabios.core.user.domain.exception.InvalidAppleTokenException;
import app.sabios.core.user.domain.exception.InvalidGoogleTokenException;
import app.sabios.core.user.domain.exception.InvalidRefreshTokenException;
import app.sabios.core.user.domain.exception.WeakPasswordException;
import app.sabios.payment.domain.InvalidStripeSignatureException;
import app.sabios.shared.ddd.DomainException;
import app.sabios.shared.ddd.HibernateRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Translates exceptions into a consistent structured response:
 *
 * <pre>{@code
 * { "success": false, "errors": [ { "code": "...", "message": "..." } ] }
 * }</pre>
 *
 * Frontend {@code bus.helper.ts} consumes this shape via
 * {@code isHttpBusErrorResponse()} and {@code defaultError()}.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler({ InvalidCredentialsException.class, InvalidRefreshTokenException.class })
    public ResponseEntity<Map<String, Object>> handleUnauthorized(DomainException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(AccountTemporarilyLockedException.class)
    public ResponseEntity<Map<String, Object>> handleLocked(AccountTemporarilyLockedException ex) {
        return ResponseEntity.status(HttpStatus.LOCKED).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(EmailNotVerifiedException.class)
    public ResponseEntity<Map<String, Object>> handleEmailNotVerified(EmailNotVerifiedException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(GoogleAccountHasNoPasswordException.class)
    public ResponseEntity<Map<String, Object>> handleGoogleNoPassword(GoogleAccountHasNoPasswordException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(InvalidGoogleTokenException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidGoogleToken(InvalidGoogleTokenException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(InvalidAppleTokenException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidAppleToken(InvalidAppleTokenException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(AppleEmailUnavailableException.class)
    public ResponseEntity<Map<String, Object>> handleAppleEmailUnavailable(AppleEmailUnavailableException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(WeakPasswordException.class)
    public ResponseEntity<Map<String, Object>> handleWeakPassword(WeakPasswordException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(InvalidStripeSignatureException.class)
    public ResponseEntity<Map<String, Object>> handleStripeSignature(InvalidStripeSignatureException ex) {
        return ResponseEntity.badRequest().body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(AvatarRequiresPaidTierException.class)
    public ResponseEntity<Map<String, Object>> handlePaymentRequired(AvatarRequiresPaidTierException ex) {
        return ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(LeagueRequiresPlatinumException.class)
    public ResponseEntity<Map<String, Object>> handlePlatinumRequired(LeagueRequiresPlatinumException ex) {
        return ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED)
            .body(error(ex.code(), "La imagen personalizada requiere Liga PLATINUM"));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleUploadTooLarge(MaxUploadSizeExceededException ex) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
            .body(error("FILE_TOO_LARGE", "El archivo supera el tamaño máximo permitido."));
    }

    @ExceptionHandler(DomainException.class)
    public ResponseEntity<Map<String, Object>> handleDomainException(DomainException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(error(ex.code(), ex.getMessage()));
    }

    @ExceptionHandler(HibernateRepository.EntityNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNotFound(HibernateRepository.EntityNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(error("NOT_FOUND", ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        List<Map<String, String>> errors = ex.getBindingResult().getFieldErrors().stream()
            .map(fe -> Map.of(
                "code", "VALIDATION",
                "field", fe.getField(),
                "message", fe.getDefaultMessage() != null ? fe.getDefaultMessage() : "invalid"
            ))
            .collect(Collectors.toList());
        return ResponseEntity.badRequest().body(Map.of("success", false, "errors", errors));
    }

    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleResponseStatus(org.springframework.web.server.ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode())
            .body(error(ex.getReason() != null ? "FORBIDDEN" : "ERROR", ex.getReason()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegal(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(error("BAD_REQUEST", ex.getMessage()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGeneric(Exception ex) {
        // Never expose internal exception details to the client — log them for ops.
        org.slf4j.LoggerFactory.getLogger(GlobalExceptionHandler.class)
            .error("[unhandled] {}: {}", ex.getClass().getSimpleName(), ex.getMessage(), ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
            .body(error("INTERNAL_ERROR", "Error interno del servidor."));
    }

    private Map<String, Object> error(String code, String message) {
        return Map.of(
            "success", false,
            "errors", List.of(Map.of("code", code, "message", message != null ? message : ""))
        );
    }
}
