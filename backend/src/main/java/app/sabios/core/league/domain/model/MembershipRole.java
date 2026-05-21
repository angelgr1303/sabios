package app.sabios.core.league.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object for the role of a member inside a league.
 *
 * <p>Owners can rename, customize, kick, and upgrade. Members can leave.</p>
 */
@Embeddable
@Access(AccessType.FIELD)
public class MembershipRole {

    public static final String OWNER  = "owner";
    public static final String MEMBER = "member";

    private static final List<String> VALUES = List.of(OWNER, MEMBER);

    @Column(name = "role", length = 16, nullable = false)
    private String value;

    protected MembershipRole() {
        // Hibernate requires a no-arg ctor.
    }

    private MembershipRole(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid MembershipRole: " + value);
        }
        this.value = value;
    }

    public static MembershipRole owner()  { return new MembershipRole(OWNER); }
    public static MembershipRole member() { return new MembershipRole(MEMBER); }

    public static MembershipRole of(String value) { return new MembershipRole(value); }

    public boolean isOwner()  { return OWNER.equals(value); }
    public boolean isMember() { return MEMBER.equals(value); }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof MembershipRole other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
