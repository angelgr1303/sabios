package app.sabios.api.infrastructure.controller.v1.user;

import app.sabios.core.infrastructure.security.session.Session;
import app.sabios.core.infrastructure.security.session.SessionUser;
import app.sabios.core.user.application.query.UserView;
import app.sabios.core.user.domain.command.UpdateDisplayName;
import app.sabios.core.user.domain.model.UserRepository;
import app.sabios.shared.ddd.CommandBus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Profile endpoints for the authenticated user.
 *
 * <p>{@code GET /} returns the {@link UserView} of the caller; {@code POST /display-name}
 * dispatches an {@link UpdateDisplayName} command via the bus.
 */
@RestController
@RequestMapping("/api/v1/user/me")
public class MeController {

    private final CommandBus bus;
    private final UserRepository userRepository;
    private final Session session;

    public MeController(CommandBus bus, UserRepository userRepository, Session session) {
        this.bus = bus;
        this.userRepository = userRepository;
        this.session = session;
    }

    @GetMapping
    public UserView me(HttpServletRequest request) {
        SessionUser me = session.me(request);
        return UserView.of(userRepository.find(me.id()));
    }

    @PostMapping("/display-name")
    public Object updateDisplayName(
        HttpServletRequest request,
        @Valid @RequestBody UpdateDisplayNameRequest body
    ) {
        SessionUser me = session.me(request);
        return bus.handle(body.toCommand(me.id()));
    }

    // --- Request DTOs ----------------------------------------------------------

    public record UpdateDisplayNameRequest(@NotBlank @Size(max = 80) String displayName) {
        public UpdateDisplayName toCommand(String userId) {
            return new UpdateDisplayName(userId, displayName);
        }
    }
}
