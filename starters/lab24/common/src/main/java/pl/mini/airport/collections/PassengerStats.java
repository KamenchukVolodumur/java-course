package pl.mini.airport.collections;

import java.util.List;

/** ConcurrentHashMap&lt;String, LongAdder&gt;. */
public class PassengerStats {

    public void record(String destination) {
        throw new UnsupportedOperationException("TODO");
    }

    public long count(String destination) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The n destinations with the most passengers, ties broken by name. */
    public List<String> top(int n) {
        throw new UnsupportedOperationException("TODO");
    }
}
