package pl.mini.flights.stream;

import pl.mini.flights.model.Offer;

import java.time.Duration;
import java.util.concurrent.Flow;

/** Requests batch elements at a time, processes each with a delay and cancels the subscription after limit offers. */
public class PrintingSubscriber implements Flow.Subscriber<Offer> {

    public PrintingSubscriber(int batch, int limit, Duration delay) {
        throw new UnsupportedOperationException("TODO");
    }

    /** How many offers onNext has received. */
    public int received() {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void onSubscribe(Flow.Subscription subscription) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void onNext(Offer item) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void onError(Throwable throwable) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public void onComplete() {
        throw new UnsupportedOperationException("TODO");
    }
}
