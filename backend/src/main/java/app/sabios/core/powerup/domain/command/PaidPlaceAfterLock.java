package app.sabios.core.powerup.domain.command;

import app.sabios.shared.ddd.Command;

/**
 * Buy & apply a {@code paid_place} power-up (repesca): PLACE a match-level pick
 * you forgot, into a LOCKED jornada, as long as that specific match has not
 * kicked off yet.
 *
 * <p>Unlike {@link RepickAfterLock} (which CHANGES an existing pick), this CREATES
 * a brand-new prediction in the {@code (userId, leagueId, type, matchId)} slot.
 * The slot must be empty — if a pick already exists, the repick "change" flow
 * applies instead.</p>
 *
 * <ul>
 *   <li>{@code id} — power-up usage id.</li>
 *   <li>{@code matchId} — the target match (must not have kicked off yet).</li>
 *   <li>{@code type} — one of {@code match_exact} / {@code match_cards} /
 *       {@code match_mvp} / {@code match_scorer}.</li>
 *   <li>{@code payloadJson} — serialized prediction payload for that type.</li>
 * </ul>
 */
public record PaidPlaceAfterLock(
    String id,
    String userId,
    String leagueId,
    String matchId,
    String type,
    String payloadJson
) implements Command {
}
