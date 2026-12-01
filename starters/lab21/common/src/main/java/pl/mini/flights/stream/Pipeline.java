package pl.mini.flights.stream;

import pl.mini.flights.model.Query;
import pl.mini.flights.provider.FlightProvider;

import java.util.List;

/** Producer-consumer: providers put offers into an ArrayBlockingQueue&lt;Offer&gt;(100); a poison pill per consumer. */
public final class Pipeline {
    private Pipeline() { }

    /** Returns how many offers the consumers processed in total; failing providers are skipped. */
    public static int run(List<FlightProvider> providers, Query q, int consumers) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
