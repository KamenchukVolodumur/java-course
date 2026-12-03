package pl.mini.flights.async;

import pl.mini.flights.model.Offer;
import pl.mini.flights.model.Query;
import pl.mini.flights.provider.FlightProvider;
import pl.mini.flights.provider.RateService;

import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;

/** Stage 3. */
public class AsyncSearch {

    /** io — your own executor for the blocking provider calls (not the commonPool). */
    public AsyncSearch(List<FlightProvider> providers, RateService rates, Executor io) {
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Returns the future result at once, without blocking the caller; once every provider has answered
     * (or timed out), it holds all the offers sorted by price.
     * supplyAsync per provider on io, completeOnTimeout(List.of(), 1 s), exceptionally -&gt; List.of(),
     * allOf(...).thenApply(...) -&gt; one list sorted by price.
     */
    public CompletableFuture<List<Offer>> search(Query q) {
        throw new UnsupportedOperationException("TODO");
    }

    /** The same, with every price converted to PLN through RateService and thenCompose (scale 2, HALF_UP). */
    public CompletableFuture<List<Offer>> searchInPln(Query q) {
        throw new UnsupportedOperationException("TODO");
    }
}
