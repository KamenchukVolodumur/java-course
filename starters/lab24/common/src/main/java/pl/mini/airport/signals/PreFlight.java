package pl.mini.airport.signals;

import java.time.Duration;

public final class PreFlight {
    private PreFlight() { }

    /** Runs every task in its own thread and waits on a CountDownLatch; false = a flight delay (timeout). */
    public static boolean prepare(Duration timeout, Runnable... tasks) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
