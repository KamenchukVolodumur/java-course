package pl.mini.airport.shared;

import java.time.Duration;

/** A Semaphore with count permits. */
public class Runways {

    public Runways(int count) {
        throw new UnsupportedOperationException("TODO");
    }

    /** tryAcquire(timeout); if a runway is free runs landing and releases it in finally. False = "holding". */
    public boolean tryLand(Duration timeout, Runnable landing) throws InterruptedException {
        throw new UnsupportedOperationException("TODO");
    }
}
