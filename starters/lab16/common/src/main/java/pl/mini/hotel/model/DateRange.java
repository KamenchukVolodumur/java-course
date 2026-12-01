package pl.mini.hotel.model;

import java.time.LocalDate;

/** [from, to): the guest arrives on {@code from} and leaves on {@code to}; from must be before to. */
public record DateRange(LocalDate from, LocalDate to) {

    public DateRange {
        // TODO (stage 1): validation
    }

    public long nights() {
        throw new UnsupportedOperationException("TODO");
    }

    /** Ranges that only touch ([1, 3) and [3, 5)) do not overlap. */
    public boolean overlaps(DateRange other) {
        throw new UnsupportedOperationException("TODO");
    }
}
