package app.sabios.core.league.domain.model;

import app.sabios.core.league.domain.command.JoinLeague;
import app.sabios.core.league.domain.command.KickMember;
import app.sabios.core.league.domain.command.LeaveLeague;
import app.sabios.core.league.domain.event.MemberJoinedLeague;
import app.sabios.core.league.domain.event.MemberKickedFromLeague;
import app.sabios.core.league.domain.event.MemberLeftLeague;
import app.sabios.shared.ddd.AggregateRoot;
import app.sabios.shared.ddd.DomainEventPublisher;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

/**
 * Aggregate root representing a user's seat in a {@link League}.
 *
 * <p>Memberships are append-only: leaving or being kicked flips the status
 * field, leaving the historical row intact. The unique constraint on
 * {@code (league_id, user_id)} therefore tolerates re-joining only if the
 * old row is first removed — for MVP we surface a domain exception in that
 * case and rely on the {@code status} column to filter active seats.</p>
 */
@Entity
@Table(
    name = "membership",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_membership_league_user",
        columnNames = {"league_id", "user_id"}
    ),
    indexes = {
        // ix_membership_league_status — drives `findActiveByLeague(leagueId)`
        // (members tab) and the (leagueId, status='active') count used by the
        // league summary projection.
        @Index(name = "ix_membership_league_status", columnList = "league_id,status"),
        // ix_membership_user_status — drives the home-leagues query
        // ("which leagues am I in?") plus the user-leagues count for quota checks.
        @Index(name = "ix_membership_user_status", columnList = "user_id,status")
    }
)
@Access(AccessType.FIELD)
public class Membership extends AggregateRoot {

    @Column(name = "league_id", nullable = false, length = 36)
    private String leagueId;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Column(name = "joined_at", nullable = false)
    private LocalDateTime joinedAt;

    @Embedded
    private MembershipRole role;

    @Embedded
    private MembershipStatus status;

    protected Membership() {
        // Hibernate requires a no-arg ctor.
    }

    private Membership(String id, String leagueId, String userId, MembershipRole role) {
        super(id);
        this.leagueId = leagueId;
        this.userId = userId;
        this.joinedAt = LocalDateTime.now();
        this.role = role;
        this.status = MembershipStatus.active();
    }

    /**
     * Build a membership for a user who is joining an existing league via
     * its invite code. Role is always {@code member}.
     */
    public Membership(JoinLeague command, String leagueId) {
        this(command.id(), leagueId, command.userId(), MembershipRole.member());
        DomainEventPublisher.publish(new MemberJoinedLeague(command));
    }

    /**
     * Build the implicit owner membership created alongside a fresh league.
     * No event is published — {@code LeagueCreated} already covers it.
     */
    public static Membership createOwnerSeat(String membershipId, String leagueId, String ownerUserId) {
        return new Membership(membershipId, leagueId, ownerUserId, MembershipRole.owner());
    }

    public void leave(LeaveLeague command) {
        this.status = MembershipStatus.left();
        touch();
        DomainEventPublisher.publish(new MemberLeftLeague(command));
    }

    public void kick(KickMember command) {
        this.status = MembershipStatus.kicked();
        touch();
        DomainEventPublisher.publish(new MemberKickedFromLeague(command));
    }

    // --- Accessors -------------------------------------------------------------

    public String leagueId()        { return leagueId; }
    public String userId()          { return userId; }
    public LocalDateTime joinedAt() { return joinedAt; }
    public MembershipRole role()    { return role; }
    public MembershipStatus status(){ return status; }
}
