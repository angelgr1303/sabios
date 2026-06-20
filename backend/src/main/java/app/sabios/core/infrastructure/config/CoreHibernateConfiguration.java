package app.sabios.core.infrastructure.config;

import jakarta.persistence.EntityManagerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.orm.jpa.LocalContainerEntityManagerFactoryBean;
import org.springframework.orm.jpa.vendor.HibernateJpaVendorAdapter;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;

import javax.sql.DataSource;
import java.util.Properties;

/**
 * Custom Hibernate / JPA configuration.
 *
 * We deliberately exclude Spring Boot's {@code HibernateJpaAutoConfiguration}
 * in {@link app.sabios.Application} so that we can:
 * <ul>
 *   <li>Scan entities from multiple base packages at once.</li>
 *   <li>Tune Hibernate dialect / DDL mode from application properties prefixed with {@code app.hibernate}.</li>
 *   <li>Own the transaction manager explicitly.</li>
 * </ul>
 */
@Configuration
@EnableTransactionManagement
public class CoreHibernateConfiguration {

    @Value("${app.hibernate.dialect}")
    private String dialect;

    @Value("${app.hibernate.hbm2ddl}")
    private String ddlMode;

    @Value("${app.hibernate.show-sql:false}")
    private String showSql;

    @Value("${app.hibernate.format-sql:false}")
    private String formatSql;

    @Bean
    public LocalContainerEntityManagerFactoryBean entityManagerFactory(DataSource dataSource) {
        LocalContainerEntityManagerFactoryBean bean = new LocalContainerEntityManagerFactoryBean();
        bean.setDataSource(dataSource);
        bean.setPackagesToScan(
            "app.sabios.core.domain.model",
            "app.sabios.core.user.domain.model",
            "app.sabios.core.tournament.domain.model",
            "app.sabios.core.league.domain.model",
            "app.sabios.core.entitlement.domain.model",
            "app.sabios.core.prediction.domain.model",
            "app.sabios.core.prediction.domain.model.reaction",
            "app.sabios.core.achievement.domain.model",
            "app.sabios.core.wallet.domain.model.coin",
            "app.sabios.core.wallet.domain.model.account",
            "app.sabios.core.wallet.domain.model.streak",
            "app.sabios.core.powerup.domain.model",
            "app.sabios.core.audit.domain.model",
            "app.sabios.core.security.domain.model",
            "app.sabios.notification.domain.model",
            "app.sabios.payment.domain.model"
        );

        HibernateJpaVendorAdapter vendor = new HibernateJpaVendorAdapter();
        bean.setJpaVendorAdapter(vendor);

        Properties props = new Properties();
        props.put("hibernate.dialect", dialect);
        props.put("hibernate.hbm2ddl.auto", ddlMode);
        props.put("hibernate.show_sql", showSql);
        props.put("hibernate.format_sql", formatSql);
        props.put("hibernate.physical_naming_strategy",
            "org.hibernate.boot.model.naming.CamelCaseToUnderscoresNamingStrategy");
        // PERF: JDBC batching. Football-data syncs persist 50+ matches per
        // tick; without batch_size each save is its own round-trip. The
        // order_inserts/updates flags let Hibernate group same-table operations
        // before flushing so the wire stays warm.
        props.put("hibernate.jdbc.batch_size", "50");
        props.put("hibernate.order_inserts", "true");
        props.put("hibernate.order_updates", "true");
        props.put("hibernate.jdbc.batch_versioned_data", "true");
        bean.setJpaProperties(props);

        return bean;
    }

    @Bean
    public PlatformTransactionManager transactionManager(EntityManagerFactory emf) {
        return new JpaTransactionManager(emf);
    }
}
