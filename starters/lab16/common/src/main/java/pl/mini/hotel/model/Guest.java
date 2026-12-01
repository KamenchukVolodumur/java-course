package pl.mini.hotel.model;

import java.util.List;

/**
 * Immutable; created only through {@link Builder} (stage 1).
 * Required: firstName, lastName, email. Every guest gets a unique id from a static counter.
 */
public final class Guest {

    // TODO (stage 1): private final fields, a private constructor taking a Builder

    public long id() { throw new UnsupportedOperationException("TODO"); }

    public String firstName() { throw new UnsupportedOperationException("TODO"); }

    public String lastName() { throw new UnsupportedOperationException("TODO"); }

    public String email() { throw new UnsupportedOperationException("TODO"); }

    public String phone() { throw new UnsupportedOperationException("TODO"); }

    public String nationality() { throw new UnsupportedOperationException("TODO"); }

    public boolean vip() { throw new UnsupportedOperationException("TODO"); }

    /** A defensive copy: List.copyOf. */
    public List<String> notes() { throw new UnsupportedOperationException("TODO"); }

    public static Builder builder() {
        return new Builder();
    }

    public static final class Builder {

        private Builder() { }

        public Builder firstName(String firstName) { throw new UnsupportedOperationException("TODO"); }

        public Builder lastName(String lastName) { throw new UnsupportedOperationException("TODO"); }

        public Builder email(String email) { throw new UnsupportedOperationException("TODO"); }

        public Builder phone(String phone) { throw new UnsupportedOperationException("TODO"); }

        public Builder nationality(String nationality) { throw new UnsupportedOperationException("TODO"); }

        public Builder vip(boolean vip) { throw new UnsupportedOperationException("TODO"); }

        public Builder notes(List<String> notes) { throw new UnsupportedOperationException("TODO"); }

        /** A missing required field -&gt; IllegalStateException("missing: email"). */
        public Guest build() {
            throw new UnsupportedOperationException("TODO");
        }
    }
}
