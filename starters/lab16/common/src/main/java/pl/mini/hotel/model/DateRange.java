package pl.mini.hotel.model;

import java.time.LocalDate;

/**
 * A stay [from, to): the guest arrives on {@code from} and leaves on {@code to}.
 * from not before to -&gt; IllegalArgumentException.
 */
public record DateRange(LocalDate from, LocalDate to) {

    public DateRange {
        // TODO (stage 1): validation
    }

    /** The number of nights: 1 to 4 March -&gt; 3. */
    public long nights() {
        throw new UnsupportedOperationException("TODO");
    }

    /** True if the two stays share at least one night. Ranges that only touch ([1, 3) and [3, 5)) do not overlap. */
    public boolean overlaps(DateRange other) {
        throw new UnsupportedOperationException("TODO");
    }
}
