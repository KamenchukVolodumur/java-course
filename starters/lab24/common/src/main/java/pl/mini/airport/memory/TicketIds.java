package pl.mini.airport.memory;

import java.time.LocalDate;
import java.util.function.Supplier;

/** LO-0001, LO-0002, ... reset daily: AtomicReference&lt;State&gt; with record State(LocalDate day, int seq) and a CAS loop. */
public class TicketIds {

    public TicketIds(Supplier<LocalDate> today) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * The next number of the day: LO-0001, LO-0002, ...; on the first call of a new day (by today) numbering
     * starts again from LO-0001. Thread-safe: two calls never get the same number.
     */
    public String next() {
        throw new UnsupportedOperationException("TODO");
    }
}
