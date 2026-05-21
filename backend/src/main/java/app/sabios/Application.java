package app.sabios;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;

/**
 * Application entry point.
 *
 * Hibernate JPA auto-configuration is **excluded**. A custom {@code CoreHibernateConfiguration}
 * builds the {@code SessionFactory} manually so that entities from multiple packages
 * (e.g. shared DDD library) can be scanned consistently and so that we can tune
 * Hibernate without fighting Spring Data JPA defaults.
 */
@SpringBootApplication(exclude = { HibernateJpaAutoConfiguration.class })
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }
}
