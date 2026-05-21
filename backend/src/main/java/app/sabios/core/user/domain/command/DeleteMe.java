package app.sabios.core.user.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * RGPD "right to be forgotten" command.
 *
 * <p>Anonymizes the user, wipes their device tokens, transfers any owned
 * leagues to the next member (or deletes the league if they were alone).</p>
 */
public record DeleteMe(String userId) implements Command {}
