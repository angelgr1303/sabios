package app.sabios.core.league.application;

import app.sabios.core.league.domain.model.MembershipRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Reusable guard that asserts the given user is an active member of a league.
 * Throws HTTP 403 otherwise. Used by all user-facing controllers that take a
 * league ID in the URL to prevent IDOR.
 */
@Service
public class MembershipGuard {

    private final MembershipRepository membershipRepository;

    public MembershipGuard(MembershipRepository membershipRepository) {
        this.membershipRepository = membershipRepository;
    }

    public void requireActiveMember(String leagueId, String userId) {
        boolean isMember = membershipRepository.findByLeagueAndUser(leagueId, userId)
            .filter(m -> "active".equals(m.status().value()))
            .isPresent();
        if (!isMember) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No eres miembro de esta liga.");
        }
    }
}
