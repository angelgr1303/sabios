package app.sabios.core.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * Serves user-uploaded content (avatars, league crests, etc.) as static
 * resources under the {@code /uploads/**} URL prefix.
 *
 * <p>The on-disk location is the {@code app.upload.path} directory configured
 * in {@code application.properties} (defaults to {@code ./uploads}). The
 * frontend can render {@code <img src="http://localhost:8085/uploads/avatars/{id}.jpg">}
 * once a file has been written by the avatar upload endpoint.</p>
 *
 * <p>Spring Security must {@code permitAll()} on this path — see
 * {@link SecurityConfiguration}.</p>
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${app.upload.path:./uploads}")
    private String uploadPath;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path absolute = Paths.get(uploadPath).toAbsolutePath().normalize();
        String location = "file:" + absolute.toString() + "/";
        registry.addResourceHandler("/uploads/**")
            .addResourceLocations(location);
    }
}
