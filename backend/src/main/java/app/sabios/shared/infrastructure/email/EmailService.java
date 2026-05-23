package app.sabios.shared.infrastructure.email;

import jakarta.annotation.PostConstruct;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;

/**
 * Wraps {@link JavaMailSender} for transactional emails.
 *
 * <p>Loads HTML templates from {@code classpath:/templates/email/} via a
 * dedicated Thymeleaf engine (the global Thymeleaf MVC integration is disabled
 * so it doesn't accidentally render pages off the JSON API).</p>
 *
 * <p>Fails gracefully when SMTP isn't configured ({@code app.email.enabled=false}
 * or missing credentials): logs a WARN once and returns. {@link #send} never
 * throws — callers can treat outbound email as fire-and-forget.</p>
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private static final String TEMPLATE_PREFIX = "templates/email/";

    private final JavaMailSender mailSender;
    private final TemplateEngine templateEngine;

    @Value("${app.email.enabled:false}")
    private boolean enabled;

    @Value("${app.email.from:noreply@sabiosporra.com}")
    private String from;

    @Value("${app.email.from-name:Sabios}")
    private String fromName;

    @Value("${app.email.base-url:http://localhost:4200}")
    private String baseUrl;

    @Value("${spring.mail.username:}")
    private String smtpUser;

    @Autowired
    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
        this.templateEngine = buildEmailTemplateEngine();
    }

    @PostConstruct
    void announce() {
        if (!enabled) {
            log.warn("[email] EmailService is DISABLED (app.email.enabled=false). Outbound mail will be skipped.");
            return;
        }
        if (smtpUser == null || smtpUser.isBlank()) {
            log.warn("[email] EmailService is ENABLED but SMTP_USER is blank — sends will fail gracefully.");
            return;
        }
        log.info("[email] EmailService ENABLED. from={} <{}>", fromName, from);
    }

    /**
     * Renders a Thymeleaf template and sends it as a multipart HTML email.
     *
     * @param to       recipient address.
     * @param subject  pre-localized subject line.
     * @param template name under {@code templates/email/} without extension
     *                 (e.g. {@code "verify_email"} → {@code verify_email.html}).
     * @param model    template variables. {@code baseUrl} is auto-injected.
     */
    public void send(String to, String subject, String template, Map<String, Object> model) {
        if (!enabled) {
            log.debug("[email] skipped (disabled) — to={}, subject={}", to, subject);
            return;
        }
        if (to == null || to.isBlank()) {
            log.warn("[email] skipped — blank recipient (subject={})", subject);
            return;
        }
        try {
            Context ctx = new Context(Locale.forLanguageTag("es"));
            if (model != null) {
                model.forEach(ctx::setVariable);
            }
            ctx.setVariable("baseUrl", baseUrl);
            String html = templateEngine.process(TEMPLATE_PREFIX + template, ctx);

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(from, fromName);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);

            mailSender.send(message);
            log.info("[email] sent — to={}, template={}", to, template);
        } catch (Exception ex) {
            // Never propagate — email failures must not break the originating flow.
            log.warn("[email] failed — to={}, template={}, error={}", to, template, ex.getMessage());
        }
    }

    public boolean isEnabled() {
        return enabled;
    }

    public String baseUrl() {
        return baseUrl;
    }

    /**
     * A {@link SpringTemplateEngine} with a classpath resolver scoped to
     * {@code templates/email/}. Kept private so the rest of the app doesn't
     * accidentally route web responses through it.
     */
    private static TemplateEngine buildEmailTemplateEngine() {
        ClassLoaderTemplateResolver resolver = new ClassLoaderTemplateResolver();
        resolver.setPrefix("");
        resolver.setSuffix(".html");
        resolver.setTemplateMode("HTML");
        resolver.setCharacterEncoding(StandardCharsets.UTF_8.name());
        resolver.setCacheable(false);

        SpringTemplateEngine engine = new SpringTemplateEngine();
        engine.setTemplateResolver(resolver);
        return engine;
    }
}
