package pl.mini.flights.threads;

import pl.mini.flights.model.Offer;
import pl.mini.flights.model.Query;
import pl.mini.flights.provider.FlightProvider;

import java.time.Duration;
import java.util.List;

/** Stage 1: one Thread per provider, a thread-safe list, join(remaining time), interrupt the late ones. */
public class ThreadedSearch {

    public ThreadedSearch(List<FlightProvider> providers) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Returns the offers of the providers that answered in time; a failing provider does not affect the others
     * (an UncaughtExceptionHandler prints "provider X failed: ..."). The late threads are interrupted and joined.
     */
    public List<Offer> search(Query q, Duration timeout) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
