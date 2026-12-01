package pl.mini.airport.collections;

import java.util.concurrent.Delayed;
import java.util.concurrent.TimeUnit;

/** A flight for a DelayQueue: due at an absolute System.nanoTime() value. */
public record ScheduledDeparture(String flight, long dueNanos) implements Delayed {

    @Override
    public long getDelay(TimeUnit unit) {
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public int compareTo(Delayed other) {
        throw new UnsupportedOperationException("TODO");
    }
}
