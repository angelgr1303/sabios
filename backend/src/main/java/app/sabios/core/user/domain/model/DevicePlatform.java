package app.sabios.core.user.domain.model;

import jakarta.persistence.Access;
import jakarta.persistence.AccessType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;
import java.util.Objects;

/**
 * Value object for the platform of a registered push device.
 *
 * <p>{@code ios}, {@code android}, or {@code web}. Backed by a String so we
 * never accumulate the rigidity of Java enums (see {@code MembershipRole}).</p>
 */
@Embeddable
@Access(AccessType.FIELD)
public class DevicePlatform {

    public static final String IOS     = "ios";
    public static final String ANDROID = "android";
    public static final String WEB     = "web";

    private static final List<String> VALUES = List.of(IOS, ANDROID, WEB);

    @Column(name = "platform", length = 16, nullable = false)
    private String value;

    protected DevicePlatform() {
        // Hibernate requires a no-arg ctor.
    }

    private DevicePlatform(String value) {
        if (!VALUES.contains(value)) {
            throw new IllegalArgumentException("Invalid DevicePlatform: " + value);
        }
        this.value = value;
    }

    public static DevicePlatform ios()     { return new DevicePlatform(IOS); }
    public static DevicePlatform android() { return new DevicePlatform(ANDROID); }
    public static DevicePlatform web()     { return new DevicePlatform(WEB); }

    public static DevicePlatform of(String value) {
        if (value == null) return web();
        return new DevicePlatform(value.toLowerCase());
    }

    public String value() { return value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof DevicePlatform other)) return false;
        return Objects.equals(value, other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }
}
