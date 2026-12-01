package pl.mini.flights.parallel;

import pl.mini.flights.model.Offer;

import java.util.concurrent.RecursiveTask;

/** The cheapest offer of offers[from, to); below THRESHOLD elements it is computed sequentially. */
public class MinPriceTask extends RecursiveTask<Offer> {

    public static final int THRESHOLD = 10_000;

    public MinPriceTask(Offer[] offers, int from, int to) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    protected Offer compute() {
        throw new UnsupportedOperationException("TODO");
    }
}
