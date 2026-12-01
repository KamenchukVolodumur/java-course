package pl.mini.airport.memory;

import java.time.LocalDate;
import java.util.function.Supplier;

/** LO-0001, LO-0002, ... reset daily: AtomicReference&lt;State&gt; with record State(LocalDate day, int seq) and a CAS loop. */
public class TicketIds {

    public TicketIds(Supplier<LocalDate> today) {
        throw new UnsupportedOperationException("TODO");
    }

    public String next() {
        throw new UnsupportedOperationException("TODO");
    }
}
