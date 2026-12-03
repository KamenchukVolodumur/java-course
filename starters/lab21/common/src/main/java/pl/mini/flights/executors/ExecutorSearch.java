package pl.mini.flights.executors;

import pl.mini.flights.model.Offer;
import pl.mini.flights.model.Query;
import pl.mini.flights.provider.FlightProvider;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;

/** Stage 2: a newFixedThreadPool, invokeAll / invokeAny. */
public class ExecutorSearch implements AutoCloseable {

    public ExecutorSearch(List<FlightProvider> providers, int threads) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * The offers of all providers that answered within timeout.
     * invokeAll(tasks, timeout): success, ExecutionException (log getCause()), CancellationException (too late).
     */
    public List<Offer> searchAll(Query q, Duration timeout) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }

    /** The offers of only one provider — the first that answered successfully; the other tasks are cancelled. invokeAny. */
    public List<Offer> searchFastest(Query q) throws InterruptedException, ExecutionException {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Stops the pool: lets tasks finish within timeout and interrupts those that did not.
     * shutdown -&gt; awaitTermination -&gt; shutdownNow -&gt; awaitTermination; restores the interrupt flag.
     * Returns true if the pool terminated.
     */
    public static boolean shutdownGracefully(ExecutorService pool, Duration timeout) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void close() {
        throw new UnsupportedOperationException("TODO");
    }
}
