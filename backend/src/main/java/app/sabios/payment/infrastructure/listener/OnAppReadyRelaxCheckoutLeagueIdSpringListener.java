package app.sabios.payment.infrastructure.listener;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * One-time schema fix executed on boot: relaxes
 * {@code checkout_session.league_id} from NOT NULL to NULL.
 *
 * <p><b>Por qué existe:</b> los checkouts de packs de SabiCoins son globales
 * de usuario e insertan {@code league_id = NULL}, pero la tabla se creó en la
 * era premium-only con NOT NULL. Hibernate ({@code hbm2ddl=update}) añade
 * columnas nuevas pero <b>nunca relaja</b> un NOT NULL existente, así que sin
 * este fix la primera compra de coins en prod fallaría con una violación de
 * constraint. Este proyecto no usa Flyway; el arreglo vive aquí, junto al
 * resto de bootstrap idempotente.</p>
 *
 * <p>Idempotente y seguro: consulta {@code information_schema} primero y solo
 * ejecuta el ALTER cuando la columna sigue siendo NOT NULL. Cualquier fallo se
 * loguea sin tumbar el arranque (p. ej. en tests con H2 u otros dialectos).</p>
 */
@Component
public class OnAppReadyRelaxCheckoutLeagueIdSpringListener {

    private static final Logger log =
        LoggerFactory.getLogger(OnAppReadyRelaxCheckoutLeagueIdSpringListener.class);

    @PersistenceContext
    private EntityManager em;

    @EventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void relaxLeagueIdColumn(ApplicationReadyEvent event) {
        try {
            Number notNull = (Number) em.createNativeQuery(
                    "SELECT COUNT(*) FROM information_schema.columns " +
                    "WHERE table_schema = DATABASE() " +
                    "  AND table_name = 'checkout_session' " +
                    "  AND column_name = 'league_id' " +
                    "  AND is_nullable = 'NO'")
                .getSingleResult();
            if (notNull == null || notNull.intValue() == 0) {
                return; // ya es NULLable (o la tabla aún no existe) — no-op
            }
            em.createNativeQuery(
                    "ALTER TABLE checkout_session MODIFY league_id VARCHAR(36) NULL")
                .executeUpdate();
            log.info("[schema-fix] checkout_session.league_id relajado a NULL (necesario para checkouts de coin packs).");
        } catch (Exception e) {
            log.warn("[schema-fix] no se pudo verificar/relajar checkout_session.league_id: {}", e.getMessage());
        }
    }
}
