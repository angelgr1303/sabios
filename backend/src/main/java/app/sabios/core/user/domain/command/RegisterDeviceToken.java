package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

public record RegisterDeviceToken(
    String userId,
    String token,
    String platform
) implements Command {}
