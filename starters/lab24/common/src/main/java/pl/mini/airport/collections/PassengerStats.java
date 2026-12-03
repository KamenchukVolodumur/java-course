package pl.mini.airport.collections;

import java.util.List;

/** Passenger counts by destination, in a ConcurrentHashMap&lt;String, LongAdder&gt;. */
public class PassengerStats {

    /** Adds one passenger to destination. */
    public void record(String destination) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The number of passengers to destination (0 if none). */
    public long count(String destination) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The n destinations with the most passengers, ties broken by name. */
    public List<String> top(int n) {
        throw new UnsupportedOperationException("TODO");
    }
}
