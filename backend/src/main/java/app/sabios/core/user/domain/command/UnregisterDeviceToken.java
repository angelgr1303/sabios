package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

public record UnregisterDeviceToken(String userId, String token) implements Command {}
